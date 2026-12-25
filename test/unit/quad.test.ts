import { expect, test } from 'vitest';

import { cornersAt, flatten, isLevel, type Quad, seenAs } from '@/components/glass/quad';

const turned: Quad = [
  { x: 120, y: 80 },
  { x: 430, y: 40 },
  { x: 460, y: 260 },
  { x: 90, y: 230 }
];

test('a flat sheet is its own nearest rectangle', () => {
  const sheet = { x: 300, y: 200, width: 240, height: 90, angle: 0.3 };
  const back = flatten(cornersAt(sheet));
  for (const [key, value] of Object.entries(sheet)) expect(back[key as keyof typeof sheet]).toBeCloseTo(value, 6);
  expect(isLevel(cornersAt({ ...sheet, angle: 0 }))).toBe(true);
  expect(isLevel(cornersAt(sheet))).toBe(false);
});

test('the glass on a turned sheet has its corners on the corners of the sheet', () => {
  const { across, down, from } = seenAs(turned);
  const at = (u: number, v: number) => {
    const depth = across[2] * u + down[2] * v + 1;
    return { x: (across[0] * u + down[0] * v + from.x) / depth, y: (across[1] * u + down[1] * v + from.y) / depth };
  };
  [at(0, 0), at(1, 0), at(1, 1), at(0, 1)].forEach((corner, i) => {
    expect(corner.x).toBeCloseTo(turned[i].x, 6);
    expect(corner.y).toBeCloseTo(turned[i].y, 6);
  });
});
