import { createMatchParticipants, MATCH_PARTICIPANT_COUNT, scoreMatchPair } from './scoring';

export const MATCH_INITIAL_SEED = 1;
export const MATCH_PAIR_COUNT = (MATCH_PARTICIPANT_COUNT * (MATCH_PARTICIPANT_COUNT - 1)) / 2;
export const MATCH_GROUP_SIZE = 6;
export const MATCH_BEAM_WIDTH = 2048;

// The prototype spaces the starting state for each replay seed.
const SEED_STRIDE = 9973;
const SEED_OFFSET = 17;

interface MatchCandidate {
  readonly members: readonly number[];
  readonly score: number;
}

interface MatchExtension {
  readonly parent: MatchCandidate;
  readonly member: number;
  readonly score: number;
}

export interface MatchSimulation {
  readonly participantCount: number;
  /** Row-major symmetric values. Diagonal cells have a score of zero. */
  readonly scores: Float32Array;
  /** Row-major symmetric reveal order, starting at zero. Skip diagonal cells. */
  readonly pairRanks: Int16Array;
  /** Final beam winner in ascending participant order. Participant zero is "you". */
  readonly matchedGroup: readonly number[];
}

function findMatchedGroup(scores: Float32Array): readonly number[] {
  let beam: MatchCandidate[] = [{ members: [0], score: 0 }];
  for (let step = 1; step < MATCH_GROUP_SIZE; step++) {
    const extensions: MatchExtension[] = [];
    for (const parent of beam) {
      // Ascending member IDs mean each group is proposed only once.
      const firstMember = parent.members[parent.members.length - 1] + 1;
      for (let member = firstMember; member < MATCH_PARTICIPANT_COUNT; member++) {
        let addedScore = 0;
        for (const existing of parent.members) addedScore += scores[existing * MATCH_PARTICIPANT_COUNT + member];
        extensions.push({ parent, member, score: parent.score + addedScore });
      }
    }

    // Stable sorting retains parent order and then member order on ties.
    extensions.sort((a, b) => b.score - a.score);
    beam = extensions.slice(0, MATCH_BEAM_WIDTH).map(({ parent, member, score }) => ({
      members: parent.members.concat(member),
      score
    }));
  }
  return beam[0].members;
}

function createPairRanks(): Int16Array {
  const pairs: [number, number][] = [];
  for (let row = 0; row < MATCH_PARTICIPANT_COUNT; row++) {
    for (let column = row + 1; column < MATCH_PARTICIPANT_COUNT; column++) pairs.push([row, column]);
  }
  // The reveal sweeps by row + column, then by row within each diagonal.
  pairs.sort(([a, b], [c, d]) => a + b - (c + d) || a - c);

  const ranks = new Int16Array(MATCH_PARTICIPANT_COUNT * MATCH_PARTICIPANT_COUNT);
  pairs.forEach(([row, column], rank) => {
    ranks[row * MATCH_PARTICIPANT_COUNT + column] = rank;
    ranks[column * MATCH_PARTICIPANT_COUNT + row] = rank;
  });
  return ranks;
}

/** Build fresh matching data for a replay seed owned by the home scene. */
export function simulateMatch(seed: number): MatchSimulation {
  const randomSeed = seed * SEED_STRIDE + SEED_OFFSET;
  if (!Number.isSafeInteger(seed) || seed < MATCH_INITIAL_SEED || !Number.isSafeInteger(randomSeed)) {
    throw new RangeError('The matching seed must be a positive integer with an exact replay seed.');
  }
  const participants = createMatchParticipants(randomSeed);
  const scores = new Float32Array(MATCH_PARTICIPANT_COUNT * MATCH_PARTICIPANT_COUNT);
  for (let row = 0; row < MATCH_PARTICIPANT_COUNT; row++) {
    for (let column = row + 1; column < MATCH_PARTICIPANT_COUNT; column++) {
      const score = scoreMatchPair(participants[row], participants[column]);
      scores[row * MATCH_PARTICIPANT_COUNT + column] = score;
      scores[column * MATCH_PARTICIPANT_COUNT + row] = score;
    }
  }

  return {
    participantCount: MATCH_PARTICIPANT_COUNT,
    scores,
    pairRanks: createPairRanks(),
    matchedGroup: findMatchedGroup(scores)
  };
}
