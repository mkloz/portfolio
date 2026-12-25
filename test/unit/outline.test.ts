import { expect, test } from 'vitest';

import { type Outline, POINTS, roundPoints, within } from '@/components/glass/outline';

const [WIDTH, HEIGHT, RADIUS] = [180, 60, 22];
const at = (points: Float32Array, i: number) => {
  const k = 2 * (i % POINTS);
  return [points[k], points[k + 1]] as const;
};

test('the points of a pill lie on its edge, evenly, clockwise from the middle of its top', () => {
  const points = roundPoints(WIDTH, HEIGHT, RADIUS);
  expect(at(points, 0)).toEqual([0, -HEIGHT / 2]);
  expect(at(points, 1)[0]).toBeGreaterThan(0);
  const steps: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const [x, y] = at(points, i);
    const [outX, outY] = [Math.abs(x) - (WIDTH / 2 - RADIUS), Math.abs(y) - (HEIGHT / 2 - RADIUS)];
    const away = Math.hypot(Math.max(0, outX), Math.max(0, outY)) - RADIUS;
    expect(away).toBeCloseTo(0, 3);
    const [nextX, nextY] = at(points, i + 1);
    steps.push(Math.hypot(nextX - x, nextY - y));
  }
  expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.05);
});

test('the inside of an outline follows its bays and not its box', () => {
  // A letter C, open to the right.
  const letter = [-20, -20, 20, -20, 20, -10, -10, -10, -10, 10, 20, 10, 20, 20, -20, 20];
  const outline = { points: Float32Array.from(letter) } as unknown as Outline;
  expect(within(outline, -15, 0)).toBe(true);
  expect(within(outline, 15, -15)).toBe(true);
  expect(within(outline, 10, 0)).toBe(false);
  expect(within(outline, 30, 0)).toBe(false);
});
