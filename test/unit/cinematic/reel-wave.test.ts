import { describe, expect, it } from 'vitest';

import { type Brush, createWave, rippleAt, swellAt, waveShare } from '@/pages/cinematic/home/wave';

const FRAME = 1 / 60;
/** Drive the wave for a time; returns its strength frame by frame. */
const drive = (wave: ReturnType<typeof createWave>, seconds: number, turn: number, brush: Brush | null = null) =>
  Array.from({ length: Math.round(seconds / FRAME) }, () => {
    wave.step(FRAME, turn, brush);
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

  it('wobbles past its rest when the drum stops, and is gone within a second', () => {
    const wave = createWave();
    drive(wave, 1, 3);
    const after = drive(wave, 1, 0);
    expect(Math.min(...after)).toBeLessThan(-0.1);
    expect(after.at(-1)).toBe(0);
    expect(wave.step(FRAME, 0, null)).toBe(false);
  });

  it('answers a quick brush where it was brushed, not a slow one, and forgets it within a second', () => {
    const slow = createWave();
    expect(Math.max(...drive(slow, 0.3, 0, { speed: 500, at: 0.3 }))).toBe(0);
    const wave = createWave();
    const during = drive(wave, 0.15, 0, { speed: 2900, at: 0.3 });
    expect(Math.max(...during)).toBeGreaterThan(0.3);
    expect(wave.touch?.at).toBeCloseTo(0.3, 5);
    expect(drive(wave, 0.95, 0).at(-1)).toBe(0);
    expect(wave.touch).toBeNull();
  });

  it('leaves a brush alone while the drum turns', () => {
    const wave = createWave();
    drive(wave, 0.2, 2);
    drive(wave, 0.1, 2, { speed: 3000, at: 0.5 });
    expect(wave.touch).toBeNull();
  });

  it('is only on the picture in the middle and the one taking its place', () => {
    expect(waveShare(0)).toBe(1);
    expect(waveShare(-0.5)).toBe(1);
    expect(waveShare(1)).toBe(0);
  });

  it('repeats without a seam and stays within what the map can hold', () => {
    for (let x = 0; x <= 1; x += 0.25)
      for (let y = 0; y < 1; y += 0.05) {
        const [here, next] = [swellAt(x, y), swellAt(x, y + 1)];
        expect(next[0]).toBeCloseTo(here[0], 6);
        expect(next[1]).toBeCloseTo(here[1], 6);
        expect(Math.abs(here[0])).toBeLessThanOrEqual(1);
      }
    expect(rippleAt(0.5, 0.5)[0]).toBe(1);
    expect(Math.abs(rippleAt(0.5, 0)[0])).toBeLessThan(0.001);
  });
});
