import { describe, expect, it } from 'vitest';

import { createStir, quickness } from '@/lib/cinematic/stir';

const FRAME = 1 / 60;

describe('light that comes apart in motion', () => {
  it('counts neither a drift nor more than quick', () => {
    expect(quickness(20, 40, 400)).toBe(0);
    expect(quickness(-220, 40, 400)).toBeCloseTo(0.5);
    expect(quickness(9000, 40, 400)).toBe(1);
  });

  it('parts at once and joins again soon after, until nothing is left of it', () => {
    const stir = createStir();
    for (let i = 0; i < 15; i++) stir.step(FRAME, 1);
    expect(stir.value).toBeGreaterThan(0.85);
    for (let i = 0; i < 6; i++) expect(stir.step(FRAME, 0)).toBe(true);
    expect(stir.value).toBeGreaterThan(0.5);
    let frames = 0;
    while (stir.step(FRAME, 0)) frames++;
    expect(stir.value).toBe(0);
    expect(frames * FRAME).toBeLessThan(1.5);
  });

  it('is whole at once when nothing may move', () => {
    const stir = createStir();
    stir.step(FRAME, 1);
    stir.still();
    expect(stir.value).toBe(0);
  });
});
