import { describe, expect, it } from 'vitest';

import { springAt, springPath } from '@/pages/project-detail/spring';

const STIFFNESS = 13;

describe('the spring a gallery picture comes to rest on', () => {
  it('starts where it was let go, at the speed it had', () => {
    const from = { x: -240, v: -900 };
    expect(springAt(from, 0, STIFFNESS)).toEqual(from);
    const soon = springAt(from, 0.001, STIFFNESS);
    expect((soon.x - from.x) / 0.001).toBeCloseTo(from.v, -2);
  });

  it('reaches its place without passing it, unless it was thrown there', () => {
    const { path, duration } = springPath({ x: 1200, v: 0 }, STIFFNESS);
    expect(path[0]).toBe(1200);
    expect(path.at(-1)).toBe(0);
    expect(Math.min(...path)).toBeGreaterThanOrEqual(0);
    expect(path).toEqual([...path].sort((a, b) => b - a));
    expect(duration).toBeLessThan(1000);
  });

  it('carries on from the middle of a move without a jump', () => {
    const from = { x: 1200, v: 0 };
    const half = springAt(from, 0.1, STIFFNESS);
    const later = springAt(half, 0.1, STIFFNESS);
    const whole = springAt(from, 0.2, STIFFNESS);
    expect(later.x).toBeCloseTo(whole.x, 6);
    expect(later.v).toBeCloseTo(whole.v, 6);
  });
});
