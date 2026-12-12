import { describe, expect, it } from 'vitest';

import { buildFeatureCells, featureBirth, featureGrowth, resetFeatureCells } from '@/pages/cinematic/project/features';

const labels = ['Matching', 'Group chat', 'Moderation', 'Events'];
const measure = (text: string) => text.length * 9;

describe('Findafew feature cells', () => {
  it('grow a whole cell at a time under reduced motion, and smoothly otherwise', () => {
    for (let count = 2; count <= 40; count++) {
      let previous = 0;
      for (let progress = 0; progress <= 1; progress += 0.01) {
        const grow = featureGrowth(progress, count, true);
        const { whole, fraction } = featureBirth(grow, count);
        // No cell is ever caught half grown, and the count never steps back.
        expect(fraction).toBe(0);
        expect(whole).toBeGreaterThanOrEqual(previous);
        previous = whole;
      }
      expect(featureBirth(featureGrowth(1, count, true), count).whole).toBe(count);
      expect(featureGrowth(0.37, count, false)).toBe(0.37);
    }
  });

  it('count every cell that has fully grown, even when the sum lands a hair under it', () => {
    expect(featureBirth(7 / 15, 16)).toEqual({ whole: 8, fraction: 0 });
    expect(featureBirth(0, 16)).toEqual({ whole: 1, fraction: 0 });
    expect(featureBirth(0.5, 3).whole).toBe(2);
  });

  it('start a return visit with no pointer cell and every name unlit', () => {
    const cells = buildFeatureCells(labels, measure);
    cells.you = { x: 300, y: 200 };
    cells.light.fill(0.8);
    resetFeatureCells(cells);
    expect(cells.you).toBeNull();
    expect([...cells.light]).toEqual(labels.map(() => 0));
  });
});
