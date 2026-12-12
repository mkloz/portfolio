import { describe, expect, it } from 'vitest';

import { advanceCursor, projectPointerTarget } from '@/lib/cinematic/cursor-spring';
import {
  advanceLogoProximity,
  createLogoProjection,
  logoCenterTransform,
  logoHandoff,
  logoPlateTransform
} from '@/lib/cinematic/logo/projection';

describe('Findafew projection', () => {
  it('projects opposing corners and preserves a different perspective for front and back plates', () => {
    const northwest = createLogoProjection(0, projectPointerTarget({ x: 360, y: 225 }, false));
    const southeast = createLogoProjection(0, projectPointerTarget({ x: 1080, y: 675 }, false));

    expect(northwest.project(16, 16, 1.2)).toEqual({
      x: expect.closeTo(55.39228161646906, 11),
      y: expect.closeTo(109.10901191519352, 11),
      perspective: expect.closeTo(0.9716779992295239, 11)
    });
    expect(southeast.project(52, 68, -1.4)).toEqual({
      x: expect.closeTo(238.65869341311418, 11),
      y: expect.closeTo(375.1964598092413, 11),
      perspective: expect.closeTo(0.9952630802380964, 11)
    });
    const front = logoPlateTransform(northwest, 1.2, 5.83, 1.2);
    const back = logoPlateTransform(northwest, -1.4, 5.83, 1.2);
    expect(front.shade).toBeGreaterThan(back.shade);
    expect(front.transform[4]).toBeCloseTo(1.2 * 55.39228161646906, 11);
    expect(front.transform[5]).toBeCloseTo(1.2 * 109.10901191519352, 11);
  });

  it('levels every layer early in the hand-off and snaps only after the reduced-motion threshold', () => {
    expect(logoHandoff(0.3, false)).toBe(0);
    expect(logoHandoff(0.55, false)).toBeCloseTo(0.25, 12);
    expect(logoHandoff(1.3, false)).toBe(1);
    expect(logoHandoff(0.8, true)).toBe(0);
    expect(logoHandoff(0.8001, true)).toBe(1);

    const halfway = createLogoProjection(0.07, { x: 0.5, y: -0.5 });
    expect(halfway.tilt).toBe(0.5);
    const flat = createLogoProjection(0.14, { x: 2, y: 2 });
    const front = logoPlateTransform(flat, 1.2, 5.83, 1);
    const back = logoPlateTransform(flat, -1.4, 5.83, 1);
    expect(front.transform).toEqual(back.transform);
    expect(front.shade).toBe(1);
    expect(front.transform.slice(4)).toEqual([48, 100]);
    expect(front.transform[0]).toBeCloseTo(1 / 1.1, 12);
    expect(front.transform[3]).toBeCloseTo(1 / 1.1, 12);
  });

  it('lets normalized tilt and raw pointer proximity advance on their respective ticks', () => {
    const raw = { x: 235.82581041451618, y: 375.8969956414693 };
    const neutral = { x: 0, y: 0 };
    const resting = createLogoProjection(0, neutral);
    const first = advanceLogoProximity(resting, 0, raw);
    const next = advanceLogoProximity(resting, first.value, raw);
    expect(first).toEqual({ value: 0.14, moving: true });
    expect(next.value).toBeCloseTo(0.2604, 12);
    expect(logoCenterTransform(resting, next.value)).not.toEqual(logoCenterTransform(resting, 0));
    expect(advanceLogoProximity(resting, 0.9, null).value).toBe(0.774);
    expect(advanceLogoProximity(resting, 0.001, null).moving).toBe(false);

    const pointer = projectPointerTarget(raw, false);
    const smoothed = advanceCursor(neutral, pointer, 0.05, 5);
    expect(createLogoProjection(0, smoothed).project(16, 16, 1.2)).not.toEqual(resting.project(16, 16, 1.2));
  });
});
