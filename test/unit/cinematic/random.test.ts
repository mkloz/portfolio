import { describe, expect, it } from 'vitest';

import { createSeededRandom } from '@/lib/cinematic/random';

describe('cinematic seeded random', () => {
  it('reproduces the approved Mulberry32 sequence independently for each instance', () => {
    const first = createSeededRandom(1);
    const second = createSeededRandom(1);
    const expected = [
      0.6270739405881613, 0.002735721180215478, 0.5274470399599522, 0.9810509674716741, 0.9683778982143849
    ];

    expect(Array.from({ length: expected.length }, first)).toEqual(expected);
    expect(Array.from({ length: expected.length }, second)).toEqual(expected);
  });

  it('wraps signed and unsigned seeds to the same 32-bit state', () => {
    const signed = createSeededRandom(-1);
    const unsigned = createSeededRandom(2 ** 32 - 1);
    expect(Array.from({ length: 32 }, signed)).toEqual(Array.from({ length: 32 }, unsigned));
  });

  it('rejects fractional, non-finite, and unsafe seeds', () => {
    for (const seed of [0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => createSeededRandom(seed)).toThrow(RangeError);
    }
  });
});
