import { describe, expect, it } from 'vitest';

import { createTour, type Layer } from '@/pages/cinematic/home/process/tours';

const HERE = { stack: 5.2, app: 8 };
const FRAME = 1 / 60;
const LAYERS: readonly Layer[] = [0, 1, 2, 3];

/** Plays on until it is over or the time is up; returns what was drawn. */
const run = (tour: ReturnType<typeof createTour>, seconds: number, units = 7) => {
  const drawn = [];
  for (let at = 0; at < seconds; at += FRAME) {
    const clocks = tour.step(FRAME, HERE, units);
    if (!clocks) break;
    drawn.push(clocks);
  }
  return drawn;
};
const started = (layer: Layer) => {
  const tour = createTour();
  tour.start(layer, HERE, 7);
  return tour;
};

describe('what a layer of the build plays', () => {
  it('sets off from where the stack stands and puts it back there by itself', () => {
    for (const layer of LAYERS.filter((layer) => layer !== 1)) {
      const tour = started(layer);
      const drawn = run(tour, 40);
      expect(tour.layer).toBeNull();
      for (const end of [drawn[0], drawn[drawn.length - 1]]) {
        expect(end.stack).toBeCloseTo(HERE.stack, 1);
        expect(end.app).toBeCloseTo(HERE.app, 1);
      }
    }
  });

  it('waits at the matching, whose controls are there by then', () => {
    const tour = started(1);
    run(tour, 60);
    expect(tour.layer).toBe(1);
  });

  it('goes quicker to what is hidden in it, stands still there for a while, and then plays on', () => {
    for (const layer of [0, 3] as const) {
      const tour = createTour();
      tour.start(layer, HERE, 7, true);
      let before = 0;
      while (!tour.holds) {
        tour.step(FRAME, HERE, 7);
        before += FRAME;
      }
      expect(before).toBeLessThan(6);
      run(tour, 5);
      expect(tour.holds).toBe(true);
      const share = tour.played;
      run(tour, 40);
      expect(share).toBeLessThan(1);
      expect(tour.layer).toBeNull();
    }
  });

  it('comes back from any moment of it within three seconds, once left', () => {
    for (const layer of LAYERS)
      for (let after = 0.1; after < 22; after += 0.7) {
        const tour = started(layer);
        run(tour, after);
        if (tour.layer === null) continue;
        tour.leave();
        const back = run(tour, 3);
        expect(tour.layer).toBeNull();
        expect(back[back.length - 1].stack).toBeCloseTo(HERE.stack, 1);
        expect(back[back.length - 1].app).toBeCloseTo(HERE.app, 1);
      }
  });

  it('begins although the page is still coming to rest', () => {
    const tour = started(0);
    for (let units = 7; units < 7.2; units += 0.01) tour.step(FRAME, HERE, units);
    expect(tour.leaving).toBe(false);
    run(tour, 4, 7.2);
    expect(tour.leaving).toBe(false);
  });

  it('is left when the visitor scrolls on', () => {
    const tour = started(0);
    run(tour, 4);
    run(tour, 0.1, 7.2);
    expect(tour.leaving).toBe(true);
  });
});
