import { describe, expect, it } from 'vitest';

import {
  MATCH_BEAM_WIDTH,
  MATCH_GROUP_SIZE,
  MATCH_INITIAL_SEED,
  MATCH_PAIR_COUNT,
  simulateMatch
} from '@/lib/cinematic/matching/beam-search';

describe('matching simulation', () => {
  it('a different starting person changes the group while preserving the pool', () => {
    const first = simulateMatch(1);
    const next = simulateMatch(1, 50);
    expect(next.scores).toEqual(first.scores);
    expect(next.matchedGroup[0]).toBe(50);
    expect(new Set(next.matchedGroup).size).toBe(6);
    expect(() => simulateMatch(1, 51)).toThrow(RangeError);
  });
  it('reproduces the first three runs of the prototype', () => {
    const replays = [
      { seed: MATCH_INITIAL_SEED, members: [0, 1, 26, 35, 39, 48], scores: [75, 59, 61] },
      { seed: 2, members: [0, 2, 22, 23, 28, 43], scores: [43, 64, 45] },
      { seed: 3, members: [0, 3, 18, 29, 44, 49], scores: [63, 47, 68] }
    ];

    expect(MATCH_BEAM_WIDTH).toBe(2048);
    for (const replay of replays) {
      const result = simulateMatch(replay.seed);
      expect(result.matchedGroup).toEqual(replay.members);
      expect(result.matchedGroup).toHaveLength(MATCH_GROUP_SIZE);
      expect([result.scores[1], result.scores[2], result.scores[50]]).toEqual(replay.scores);
    }
  });

  it('repeats a seed with fresh data after an intervening replay', () => {
    const first = simulateMatch(MATCH_INITIAL_SEED);
    const replay = simulateMatch(2);
    const repeated = simulateMatch(MATCH_INITIAL_SEED);
    expect(repeated).toEqual(first);
    expect(repeated.scores).not.toBe(first.scores);
    expect(repeated.pairRanks).not.toBe(first.pairRanks);
    expect(replay.scores).not.toEqual(first.scores);
    expect(replay.pairRanks).toEqual(first.pairRanks);
  });

  it('stores every pair symmetrically and ranks the reveal by diagonal then row', () => {
    const { participantCount: count, scores, pairRanks } = simulateMatch(MATCH_INITIAL_SEED);
    expect(count).toBe(51);
    expect(scores).toBeInstanceOf(Float32Array);
    expect(pairRanks).toBeInstanceOf(Int16Array);
    expect(scores).toHaveLength(count * count);
    expect(pairRanks).toHaveLength(count * count);
    for (let participant = 0; participant < count; participant++) {
      expect(scores[participant * count + participant]).toBe(0);
      expect(pairRanks[participant * count + participant]).toBe(0);
    }

    let rank = 0;
    for (let diagonal = 1; diagonal < 2 * (count - 1); diagonal++) {
      for (let row = Math.max(0, diagonal - count + 1); row < Math.ceil(diagonal / 2); row++) {
        const column = diagonal - row;
        const forward = row * count + column;
        const reverse = column * count + row;
        expect(scores[forward]).toBe(scores[reverse]);
        expect(Number.isInteger(scores[forward]) && scores[forward] >= 0 && scores[forward] <= 100).toBe(true);
        expect(pairRanks[forward]).toBe(rank);
        expect(pairRanks[reverse]).toBe(rank);
        rank++;
      }
    }
    expect(rank).toBe(MATCH_PAIR_COUNT);
    expect(rank).toBe(1275);
  });

  it('keeps beam parent order on ties even when a tied group has earlier member IDs', () => {
    const { scores, participantCount, matchedGroup } = simulateMatch(37);
    const sumGroup = (group: readonly number[]) =>
      group.reduce(
        (total, member, index) =>
          total + group.slice(index + 1).reduce((sum, other) => sum + scores[member * participantCount + other], 0),
        0
      );

    expect(sumGroup(matchedGroup)).toBe(1067);
    expect(sumGroup([0, 4, 7, 37, 38, 45])).toBe(1067);
    expect(matchedGroup).toEqual([0, 4, 12, 37, 38, 45]);
  });

  it('rejects invalid replay counters and replay seeds that lose integer precision', () => {
    for (const seed of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
      expect(() => simulateMatch(seed)).toThrow(RangeError);
    }
  });
});
