import { describe, expect, it } from 'vitest';

import { createString } from '@/pages/cinematic/home/skills/ribbon-string';

const FRAME = 1 / 60;
const COUNT = 400;
const run = (string: ReturnType<typeof createString>, frames: number) => {
  let moving = true;
  const middle: number[] = [];
  for (let i = 0; i < frames && moving; i++) {
    moving = string.step(FRAME);
    middle.push(string.off[200]);
  }
  return { moving, middle };
};

describe('a ribbon as a string', () => {
  it('goes with the pointer where it is held, and not far away', () => {
    const string = createString(COUNT, 6);
    string.hold(200, 30);
    run(string, 60);
    expect(string.off[200]).toBeGreaterThan(24);
    expect(string.off[200]).toBeLessThanOrEqual(31);
    expect(Math.abs(string.off[20])).toBeLessThan(1.5);
  });

  it('let go, it swings past its place, dies down and lies still', () => {
    const string = createString(COUNT, 6);
    string.hold(200, 30);
    run(string, 60);
    string.release();
    const { moving, middle } = run(string, 600);
    expect(Math.min(...middle)).toBeLessThan(-4);
    expect(moving).toBe(false);
    expect(string.off.every((value) => value === 0)).toBe(true);
  });

  it('thrown, it sends a wave out to both sides, and its ends stay', () => {
    const string = createString(COUNT, 6);
    string.pluck(200, 400);
    const { middle } = run(string, 20);
    expect(Math.max(...middle)).toBeGreaterThan(8);
    expect(string.off[150]).toBeCloseTo(string.off[250], 4);
    expect(string.off[0]).toBe(0);
    expect(string.off[COUNT - 1]).toBe(0);
  });

  it('never leaves its bounds, however hard it is thrown and however long a frame takes', () => {
    const string = createString(COUNT, 6);
    for (let i = 0; i < 40; i++) {
      string.pluck(200, 1e6);
      string.step(0.4);
      expect(Math.max(...string.off.map(Math.abs))).toBeLessThan(160);
    }
  });
});
