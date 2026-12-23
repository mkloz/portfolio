import { describe, expect, it } from 'vitest';

import { advanceCursor, normalizeHomePointer } from '@/lib/cinematic/cursor-spring';
import { easeInOutCubic, easeInOutExpo, easeOutCubic, easeOutExpo, smoothstep } from '@/lib/cinematic/easing';

describe('source easing', () => {
  it('preserves cubic, exponential and smoothstep samples used by the loader and title flight', () => {
    expect([0, 0.25, 0.5, 0.75, 1].map(easeInOutCubic)).toEqual([0, 0.0625, 0.5, 0.9375, 1]);
    expect(easeOutCubic(0.5)).toBe(0.875);
    expect(easeOutExpo(0.5)).toBe(0.96875);
    expect(easeOutExpo(1)).toBe(1);
    expect(smoothstep(0.25)).toBe(0.15625);
    expect([0, 0.25, 0.5, 0.75, 1].map(easeInOutExpo)).toEqual([0, 0.015625, 0.5, 0.984375, 1]);
  });
});

describe('cursor spring', () => {
  it('normalizes a pointer sample and clamps it at the edge of the stage', () => {
    expect(normalizeHomePointer({ x: 360, y: 675 })).toEqual({ x: -0.5, y: 0.5 });
    expect(normalizeHomePointer({ x: -180, y: 1125 })).toEqual({ x: -1, y: 1 });
  });

  it('follows a new pointer from the prior position or snaps on demand', () => {
    const start = { x: 100, y: 80 };
    const target = { x: 180, y: 30 };
    expect(advanceCursor(start, target, 0, 16)).toEqual(start);
    const next = advanceCursor(start, target, 0.016, 16);
    expect(next.x).toBeCloseTo(118.06864249662013, 12);
    expect(next.y).toBeCloseTo(68.70709843961242, 12);
    expect(advanceCursor(start, target, 0, 16, true)).toEqual(target);
  });
});
