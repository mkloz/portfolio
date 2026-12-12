import { describe, expect, it } from 'vitest';

import { advanceCursor, normalizeHomePointer, projectPointerTarget } from '@/lib/cinematic/cursor-spring';
import { easeInOutCubic, easeOutCubic, easeOutExpo, smoothstep } from '@/lib/cinematic/easing';
import { createDigitRoll, digitStripOffset, ODOMETER_DIGITS, projectOdometerProgress } from '@/lib/cinematic/odometer';

describe('source easing', () => {
  it('preserves cubic, exponential and smoothstep samples used by the loader and title flight', () => {
    expect([0, 0.25, 0.5, 0.75, 1].map(easeInOutCubic)).toEqual([0, 0.0625, 0.5, 0.9375, 1]);
    expect(easeOutCubic(0.5)).toBe(0.875);
    expect(easeOutExpo(0.5)).toBe(0.96875);
    expect(easeOutExpo(1)).toBe(1);
    expect(smoothstep(0.25)).toBe(0.15625);
  });
});

describe('project odometer', () => {
  it('wraps a zero column across nine on the duplicated strip', () => {
    const zero = createDigitRoll(0, 0, 1);
    expect(zero).toEqual({ from: 4, to: 10 });
    expect(digitStripOffset(zero, 0)).toBe(-4);
    expect(ODOMETER_DIGITS[-digitStripOffset(zero, 5 / 6)]).toBe(9);
    expect(ODOMETER_DIGITS[-digitStripOffset(zero, 1)]).toBe(0);
    expect(ODOMETER_DIGITS).toHaveLength(20);
  });

  it('preserves independent columns across a decimal carry and includes separators in the character index', () => {
    const rolls = (formatted: string) =>
      [...formatted].flatMap((character, index) =>
        /\d/.test(character) ? [createDigitRoll(+character, index, 2)] : []
      );
    const before = rolls('999');
    const after = rolls('1,000');
    expect(before).toEqual([
      { from: 11, to: 19 },
      { from: 14, to: 19 },
      { from: 11, to: 19 }
    ]);
    expect(after).toEqual([
      { from: 3, to: 11 },
      { from: 2, to: 10 },
      { from: 5, to: 10 },
      { from: 2, to: 10 }
    ]);
    expect(after.map((digit) => ODOMETER_DIGITS[-digitStripOffset(digit, 1)]).join('')).toBe('1000');
  });

  it('matches Findafew’s 1.35-screen mid-roll and reduced-motion steps', () => {
    expect(projectOdometerProgress(1.35, 1, false)).toBe(0.6418574136171455);
    expect(projectOdometerProgress(1.35, 2, false)).toBe(0.3581425863828545);
    expect(projectOdometerProgress(1.35, 3, false)).toBe(0.1601545414783494);
    expect(digitStripOffset(createDigitRoll(8, 1, 1), projectOdometerProgress(1.35, 1, false))).toBeCloseTo(
      -14.77671672255431,
      13
    );
    expect(projectOdometerProgress(1.35, 1, true)).toBe(1);
    expect(projectOdometerProgress(1.35, 2, true)).toBe(0);
    expect(projectOdometerProgress(1.9, 3, false)).toBe(1);
  });
});

describe('cursor spring', () => {
  it('normalizes a pointer sample differently for home and for the project plate tilt', () => {
    expect(normalizeHomePointer({ x: 360, y: 675 })).toEqual({ x: -0.5, y: 0.5 });
    expect(normalizeHomePointer({ x: -180, y: 1125 })).toEqual({ x: -1, y: 1 });
    expect(projectPointerTarget({ x: -180, y: 1125 }, false)).toEqual({ x: -1.25, y: 1.5 });
    expect(projectPointerTarget(null, false)).toEqual({ x: 0, y: 0 });
    expect(projectPointerTarget({ x: -180, y: 1125 }, true)).toEqual({ x: 0, y: 0 });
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
