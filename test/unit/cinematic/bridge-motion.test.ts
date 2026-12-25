import { describe, expect, test } from 'vitest';

import { strain, strainOf, strainShape } from '@/lib/cinematic/spring';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import { createFullStop, type Room } from '@/pages/cinematic/home/bridge/full-stop';
import { landing, letterAt, stopAt } from '@/pages/cinematic/home/bridge/skills-word';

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

describe('the full stop, on its way to the skills', () => {
  const places = { letters: [150, 420, 610, 760, 970, 1190], stop: 1380, floor: 740, capital: 580 };
  const [start, end] = HOME_TIMELINE.bridgeWord;
  const at = (t: number) => stopAt(t, HOME, places);

  test('goes from the end of the sentence to the end of the word without a jump, and stays there', () => {
    expect(at(start).x).toBe(HOME.x);
    expect(at(start).y).toBeCloseTo(HOME.y, 6);
    const step = (end - start) / 4000;
    let before = at(start);
    for (let t = start; t < HOME_TIMELINE.wordBack[0]; t += step) {
      const now = at(t);
      expect(Math.hypot(now.x - before.x, now.y - before.y)).toBeLessThan(12);
      expect(now.y).toBeLessThanOrEqual(places.floor);
      before = now;
    }
    expect(before).toEqual({ x: places.stop, y: places.floor });
  });

  test('comes down where each letter comes up, one after another, before the ribbons', () => {
    places.letters.forEach((x, i) => {
      const down = landing(i, 6);
      expect(at(down).x).toBeCloseTo(x, 6);
      expect(at(down).y).toBeCloseTo(places.floor, 6);
      expect(letterAt(down, i, 6).up).toBe(0);
      expect(letterAt(landing(i + 1, 6), i, 6).up).toBeCloseTo(1, 9);
    });
    expect(end).toBeLessThan(HOME_TIMELINE.thIn[0]);
  });
});
