import { describe, expect, it } from 'vitest';

import { schema } from '@/data/cinematic/home-schema';
import { drawRelation, nearness, relate, tablePose } from '@/pages/cinematic/home/process/hang';

const still = { x: 0, y: 0 };

describe('the tables of the schema', () => {
  it('lie exactly in their places once they are on the sheet, wherever the pointer is', () => {
    schema.tables.forEach((_, i) => {
      const pose = tablePose(i, 1, 0, { x: 1, y: -1 });
      expect(Math.abs(pose.x) + Math.abs(pose.y) + Math.abs(pose.turn) + Math.abs(pose.pitch)).toBeCloseTo(0, 6);
      expect(pose.scale).toBeCloseTo(1, 6);
    });
  });

  it('give to the pointer, the near ones more than the far ones', () => {
    const order = schema.tables.map((_, i) => i).sort((a, b) => nearness(a) - nearness(b));
    const moves = order.map((i) => Math.abs(tablePose(i, 1, 1, { x: 1, y: 0 }).x));
    expect(moves).toEqual([...moves].sort((a, b) => a - b));
    expect(moves[0]).toBeGreaterThan(0);
    expect(moves[moves.length - 1]).toBeGreaterThan(3 * moves[0]);
  });

  it('come in turned, from away, and straighten on the way', () => {
    schema.tables.forEach((_, i) => {
      const [from, half, there] = [0, 0.5, 1].map((arrived) => tablePose(i, arrived, 1, still));
      const away = ({ x, y }: typeof from) => Math.hypot(x, y);
      expect(away(from)).toBeGreaterThan(200);
      expect(away(half)).toBeLessThan(away(from));
      expect(away(there)).toBeCloseTo(0, 6);
      expect(Math.abs(from.turn)).toBeGreaterThan(10);
      expect(there.turn).toBeCloseTo(0, 6);
    });
  });

  it('keep the ends of a relation on their edges as they move', () => {
    const [a, b] = [schema.tables[3], schema.tables[7]];
    const flat = tablePose(0, 1, 0, still);
    const { p, q, path } = drawRelation(relate(a, b), a, flat, b, { ...flat, x: 12, y: -8 });
    expect(p.x).toBeGreaterThanOrEqual(a.x);
    expect(p.x).toBeLessThanOrEqual(a.x + a.w);
    expect(q.x).toBeGreaterThanOrEqual(b.x + 12);
    expect(q.x).toBeLessThanOrEqual(b.x + b.w + 12);
    expect(path).toMatch(/^M-?[\d.]+ -?[\d.]+C(-?[\d.]+ ?){6}$/);
  });
});
