import { describe, expect, test } from 'vitest';

import { strain, strainOf, strainShape } from '@/lib/cinematic/spring';
import { createFullStop, type Room } from '@/pages/cinematic/home/bridge/full-stop';
import { DROPLET_LANDS, dropletAt, LANDING, waveAt } from '@/pages/cinematic/home/bridge/wave';
import { landedOn, runAt, runLasts } from '@/pages/cinematic/home/bridge/word-run';

const FRAME = 1 / 60;
const HOME = { x: 955, y: 578 };
const ROOM: Room = {
  left: -40,
  right: 1480,
  top: 192,
  bottom: 708,
  lines: [
    { left: 270, right: 1160, top: 493, bottom: 524 },
    { left: 485, right: 947, top: 550, bottom: 581 }
  ]
};

/** Run it until it rests, or for this many seconds. */
function run(stop: ReturnType<typeof createFullStop>, seconds: number, each?: (time: number) => void) {
  let time = 0;
  while (time < seconds && stop.step(FRAME, HOME, ROOM, () => undefined)) {
    time += FRAME;
    each?.(time);
  }
  return time;
}

describe('the full stop, kicked', () => {
  test('flies, stays inside the window and comes back to its place exactly', () => {
    for (const [vx, vy] of [
      [1200, -1200],
      [-1450, -520],
      [0, -2500],
      [2500, 300],
      [-300, -900]
    ]) {
      const stop = createFullStop();
      stop.kick(vx, vy);
      let furthest = 0;
      const time = run(stop, 12, () => {
        const x = HOME.x + stop.at.x;
        const y = HOME.y + stop.at.y;
        furthest = Math.max(furthest, Math.hypot(stop.at.x, stop.at.y));
        expect(x).toBeGreaterThanOrEqual(ROOM.left);
        expect(x).toBeLessThanOrEqual(ROOM.right);
        expect(y).toBeGreaterThanOrEqual(ROOM.top);
        expect(y).toBeLessThanOrEqual(ROOM.bottom);
      });
      expect(furthest).toBeGreaterThan(100);
      expect(time).toBeLessThan(7);
      expect(stop.loose()).toBe(false);
      expect(stop.at).toEqual({ x: 0, y: 0, size: 0 });
      expect(stop.shape()).toEqual({ angle: 0, long: 1, thin: 1 });
    }
  });

  test('is home within a third of a second once the film moves on', () => {
    const stop = createFullStop();
    stop.kick(1600, -1400);
    run(stop, 0.6);
    expect(Math.hypot(stop.at.x, stop.at.y)).toBeGreaterThan(200);
    stop.recall();
    run(stop, 0.35);
    expect(stop.loose()).toBe(false);
  });

  test('can be kicked again on the way', () => {
    const stop = createFullStop();
    stop.kick(900, -900);
    run(stop, 0.5);
    const { x } = stop.at;
    stop.kick(-1500, -600);
    run(stop, 0.1);
    expect(stop.at.x).toBeLessThan(x);
  });
});

test('a strain drawn out along a direction points that way', () => {
  const shape = strain();
  [shape.along.value, shape.across.value] = strainOf(0, 1, 0.5);
  expect(Math.abs(strainShape(shape).angle)).toBeCloseTo(Math.PI / 2, 5);
});

describe('the full stop of the skills, run over their word', () => {
  const places = { letters: [150, 420, 610, 760, 970, 1190], stop: 1380, floor: 740, capital: 580 };
  const lasts = runLasts(places.letters.length);

  test('leaves its place, comes back to it, and never jumps or goes through the floor', () => {
    expect(runAt(0, places)).toEqual({ x: places.stop, y: places.floor });
    expect(runAt(lasts, places)).toEqual({ x: places.stop, y: places.floor });
    let before = runAt(0, places);
    for (let at = 0; at <= lasts; at += 0.002) {
      const now = runAt(at, places);
      expect(Math.hypot(now.x - before.x, now.y - before.y)).toBeLessThan(12);
      expect(now.y).toBeLessThanOrEqual(places.floor + 1e-9);
      before = now;
    }
  });

  test('comes down on every letter once, from the first to the last, at its middle and on its top', () => {
    const landed = [];
    for (let at = 0; at < lasts; at += FRAME)
      for (const letter of landedOn(at, at + FRAME, 6)) {
        landed.push(letter);
        expect(Math.abs(runAt(at + FRAME, places).x - places.letters[letter])).toBeLessThan(30);
        expect(Math.abs(runAt(at + FRAME, places).y - places.floor + places.capital)).toBeLessThan(60);
      }
    expect(landed).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('the wave of the drop', () => {
  // The nearest word, a word at the end of its line, and a picture at the edge of a wide window.
  const PLACES = [{ x: 740, y: 455 }, HOME, { x: -330, y: 100 }];

  test('starts from nothing, and leaves everything there and still', () => {
    for (const place of PLACES) {
      expect(waveAt(0).met(place)).toBe(0);
      expect(waveAt(0).bob(place)).toBe(0);
      expect(waveAt(1).met(place)).toBe(1);
      expect(Math.abs(waveAt(1).bob(place))).toBeLessThan(1e-9);
    }
  });

  test('gets to what is near first, and never takes back what it has uncovered', () => {
    let before = PLACES.map(() => 0);
    for (let splash = 0; splash <= 1; splash += 0.01) {
      const met = PLACES.map((place) => waveAt(splash).met(place));
      expect(met[0]).toBeGreaterThanOrEqual(met[1]);
      expect(met[1]).toBeGreaterThanOrEqual(met[2]);
      met.forEach((now, i) => expect(now).toBeGreaterThanOrEqual(before[i]));
      before = met;
    }
  });

  test('throws up a droplet that leaves the middle and comes down where the full stop stands, as large', () => {
    const stop = { ...HOME, size: 8 };
    const first = dropletAt(0.071, stop);
    const last = dropletAt(DROPLET_LANDS - 1e-6, stop);
    expect(Math.hypot((first?.x ?? 0) - LANDING.x, (first?.y ?? 0) - LANDING.y)).toBeLessThan(12);
    expect(Math.hypot((last?.x ?? 0) - stop.x, (last?.y ?? 0) - stop.y)).toBeLessThan(0.1);
    expect(last?.width).toBeCloseTo(stop.size, 5);
    expect(dropletAt(DROPLET_LANDS, stop)).toBeNull();
  });
});
