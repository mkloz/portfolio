import { whole } from '../pieces';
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

export interface MatchSimulation {
  readonly participantCount: number;
  /** Row-major symmetric values. Diagonal cells have a score of zero. */
  readonly scores: Float32Array;
  /** Row-major symmetric reveal order, starting at zero. Skip diagonal cells. */
  readonly pairRanks: Int16Array;
  /** The chosen participant first, then the other members in ascending order. */
  readonly matchedGroup: readonly number[];
}

/**
 * The best extensions of one step, kept in a bounded heap whose root is the worst one kept. "Best" is the order a
 * stable sort by score would give: higher scores first and, among equal scores, the one proposed first. A step
 * proposes up to a hundred thousand extensions; keeping only the beam's width of them, rather than sorting and
 * slicing all of them, takes a fraction of the time and of the memory.
 */
function createBestExtensions(capacity: number) {
  const score = new Float64Array(capacity);
  const order = new Int32Array(capacity);
  const parent = new Int32Array(capacity);
  const member = new Int16Array(capacity);
  let size = 0;
  const worse = (a: number, b: number) => score[a] < score[b] || (score[a] === score[b] && order[a] > order[b]);
  const swap = (a: number, b: number) => {
    const s = score[a];
    score[a] = score[b];
    score[b] = s;
    const o = order[a];
    order[a] = order[b];
    order[b] = o;
    const p = parent[a];
    parent[a] = parent[b];
    parent[b] = p;
    const m = member[a];
    member[a] = member[b];
    member[b] = m;
  };
  const siftDown = (from: number) => {
    let at = from;
    for (;;) {
      const left = 2 * at + 1;
      const right = left + 1;
      let worst = at;
      if (left < size && worse(left, worst)) worst = left;
      if (right < size && worse(right, worst)) worst = right;
      if (worst === at) return;
      swap(at, worst);
      at = worst;
    }
  };
  return {
    /** Offer an extension; proposals arrive in order, so a later one beats the worst kept only on a higher score. */
    offer(value: number, proposed: number, from: number, added: number) {
      if (size === capacity) {
        if (value <= score[0]) return;
        score[0] = value;
        order[0] = proposed;
        parent[0] = from;
        member[0] = added;
        siftDown(0);
        return;
      }
      let at = size++;
      score[at] = value;
      order[at] = proposed;
      parent[at] = from;
      member[at] = added;
      while (at > 0) {
        const up = (at - 1) >> 1;
        if (!worse(at, up)) break;
        swap(at, up);
        at = up;
      }
    },
    /** The kept extensions, best first. */
    sorted() {
      const kept = Array.from({ length: size }, (_, index) => index);
      kept.sort((a, b) => score[b] - score[a] || order[a] - order[b]);
      return kept.map((index) => ({ parent: parent[index], member: member[index], score: score[index] }));
    }
  };
}

function* findMatchedGroup(scores: Float32Array, anchor: number): Generator<undefined, readonly number[]> {
  let beam: MatchCandidate[] = [{ members: [anchor], score: 0 }];
  for (let step = 1; step < MATCH_GROUP_SIZE; step++) {
    const best = createBestExtensions(MATCH_BEAM_WIDTH);
    let proposed = 0;
    beam.forEach((parent, parentIndex) => {
      // Ascending member IDs mean each group is proposed only once.
      const firstMember = step === 1 ? 0 : parent.members[parent.members.length - 1] + 1;
      for (let member = firstMember; member < MATCH_PARTICIPANT_COUNT; member++) {
        if (member === anchor) continue;
        let addedScore = 0;
        for (const existing of parent.members) addedScore += scores[existing * MATCH_PARTICIPANT_COUNT + member];
        best.offer(parent.score + addedScore, proposed++, parentIndex, member);
      }
    });
    const previous = beam;
    beam = best.sorted().map(({ parent, member, score }) => ({
      members: previous[parent].members.concat(member),
      score
    }));
    yield;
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
export const simulateMatch = (seed: number, anchor = 0): MatchSimulation => whole(simulation(seed, anchor));

/** The same in pieces. */
export function* simulation(seed: number, anchor = 0): Generator<undefined, MatchSimulation> {
  if (!Number.isInteger(anchor) || anchor < 0 || anchor >= MATCH_PARTICIPANT_COUNT) {
    throw new RangeError('Choose a participant from the simulated pool.');
  }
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

  yield;
  const pairRanks = createPairRanks();
  yield;
  const matchedGroup = yield* findMatchedGroup(scores, anchor);
  return { participantCount: MATCH_PARTICIPANT_COUNT, scores, pairRanks, matchedGroup };
}
