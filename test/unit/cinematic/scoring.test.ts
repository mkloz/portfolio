import { describe, expect, it } from 'vitest';

import { createMatchParticipants, type MatchParticipant, scoreMatchPair } from '@/lib/cinematic/matching/scoring';

describe('matching scores', () => {
  it('draws traits, distinct interests, and type flags in the prototype order', () => {
    const participants = createMatchParticipants(9990);

    expect(participants).toHaveLength(51);
    expect(participants[0]).toEqual({
      traits: [0.17161398886237295, 0.6187909184023738, 0.4591222352348268, 0.4106089512584731, 0.7953733781818301],
      interests: [6, 4, 0, 3],
      type: [false, true, false, false]
    });
    for (const participant of participants) {
      expect(participant.traits).toHaveLength(5);
      expect(participant.traits.every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(participant.interests.length).toBeGreaterThanOrEqual(3);
      expect(participant.interests.length).toBeLessThanOrEqual(5);
      expect(new Set(participant.interests).size).toBe(participant.interests.length);
      expect(participant.interests.every((value) => Number.isInteger(value) && value >= 0 && value < 16)).toBe(true);
      expect(participant.type).toHaveLength(4);
    }
  });

  it('uses harmonic coverage for differently sized interests and gives mirrored inputs the same score', () => {
    const a: MatchParticipant = {
      traits: [0, 0, 0, 0, 0],
      interests: [0, 1, 4],
      type: [true, true, false, false]
    };
    const b: MatchParticipant = {
      traits: [1, 0, 0, 0, 0],
      interests: [0, 2, 8, 12],
      type: [true, false, false, false]
    };

    expect(scoreMatchPair(a, b)).toBe(64);
    expect(scoreMatchPair(b, a)).toBe(64);
  });

  it('distinguishes exact, related, and disjoint interests', () => {
    const participant: MatchParticipant = {
      traits: [0, 0, 0, 0, 0],
      interests: [0, 1, 2],
      type: [false, false, false, false]
    };

    expect(scoreMatchPair(participant, participant)).toBe(100);
    expect(scoreMatchPair(participant, { ...participant, interests: [3] })).toBe(78);
    expect(scoreMatchPair(participant, { ...participant, interests: [4, 8, 12] })).toBe(60);
  });
});
