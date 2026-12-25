import { describe, expect, it } from 'vitest';

import { createWave } from '@/pages/cinematic/home/reel/wave';

const FRAME = 1 / 60;
/** Drive the wave for a time; returns its strength frame by frame. */
const drive = (wave: ReturnType<typeof createWave>, seconds: number, turn: number) =>
  Array.from({ length: Math.round(seconds / FRAME) }, () => {
    wave.step(FRAME, turn);
    return wave.strength;
  });

describe('the wave through a picture of the reel', () => {
  it('is slight on a slow turn and strong on a fast one, the other way on the way back', () => {
    const at = (turn: number) => drive(createWave(), 1.5, turn).at(-1) ?? 0;
    expect(at(0.4)).toBeLessThan(0.15);
    expect(at(4)).toBeGreaterThan(0.75);
    expect(at(40)).toBeLessThanOrEqual(1);
    expect(at(-4)).toBeCloseTo(-at(4), 5);
  });

  it('wobbles past its rest when the list stops, and is gone within a second', () => {
    const wave = createWave();
    drive(wave, 1, 3);
    const after = drive(wave, 1, 0);
    expect(Math.min(...after)).toBeLessThan(-0.1);
    expect(after.at(-1)).toBe(0);
    expect(wave.step(FRAME, 0)).toBe(false);
  });
});
