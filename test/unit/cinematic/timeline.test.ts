import { describe, expect, it } from 'vitest';

import { segmentProgress } from '@/lib/cinematic/easing';
import { beatAt, type Parts, partsAt, restAt, SCORE, timeAt, unitsAt } from '@/lib/cinematic/score';
import { advanceHomeScroll, HOME_SCROLL_END, HOME_TIMELINE, homeScrollUnits } from '@/lib/cinematic/timeline';

describe('home timeline', () => {
  it('finds the scroll of every moment it plays, and stays within its ends', () => {
    for (let units = 0; units < HOME_SCROLL_END; units += 0.0317) expect(unitsAt(timeAt(units))).toBeCloseTo(units, 6);
    expect(timeAt(-1)).toBe(0);
    expect(timeAt(HOME_SCROLL_END + 1)).toBe(timeAt(HOME_SCROLL_END));
    expect(homeScrollUnits(75, 120)).toBe(0);
    expect(homeScrollUnits(10_320, 120)).toBe(10.2);
    expect(homeScrollUnits(HOME_SCROLL_END * 1000 + 9000, 120)).toBe(HOME_SCROLL_END);
  });

  it('goes from beat to beat without a jump in any part that shows', () => {
    // The app and its stack are put in place while neither is on screen.
    const cuts: Partial<Record<keyof Parts, readonly string[]>> = {
      stack: ['gather', 'enter', 'skills'],
      app: ['gather', 'skills'],
      reel: ['fly'],
      bridge: ['drop'],
      word: ['word'],
      skills: ['ribbons']
    };
    for (const { name } of SCORE.slice(1)) {
      const at = beatAt(name);
      const [before, after] = [partsAt(at - 1e-9), partsAt(at)];
      for (const part of Object.keys(after) as (keyof Parts)[]) {
        if (!cuts[part]?.includes(name)) expect(after[part], `${part} at ${name}`).toBeCloseTo(before[part], 5);
      }
    }
  });

  it('has every scene done by the end', () => {
    const { skills, turns, arrive } = partsAt(HOME_SCROLL_END);
    expect(segmentProgress(skills, ...HOME_TIMELINE.wm)).toBe(1);
    expect([turns, arrive]).toEqual([1, 1]);
  });

  it('brings the paragraph in while the pictures splash, before the reading highlight advances', () => {
    const { bridgeTextIn, bridgeSplash, bridgeRead } = HOME_TIMELINE;
    expect(bridgeTextIn[0]).toBeGreaterThan(bridgeSplash[0]);
    expect(bridgeTextIn[0]).toBeLessThan(bridgeSplash[1]);
    expect(bridgeTextIn[1]).toBeLessThanOrEqual(bridgeRead[0]);
    const [start, end] = bridgeTextIn.map(unitsAt);
    expect(end - start).toBeGreaterThan(0.45);
  });

  it('stands still without motion where something is whole, and goes from one such place to the next', () => {
    const rests = Array.from({ length: 2000 }, (_, i) => restAt((i / 1999) * HOME_SCROLL_END));
    const places = [...new Set(rests)];
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places).toHaveLength(14);
    expect(places[0]).toBe(0);
    expect(places.at(-1)).toBe(HOME_SCROLL_END);
    // Nothing is half way: no picture on its way, no word half made.
    for (const place of places) {
      const { arrive, cards, turns } = partsAt(place);
      for (const part of [arrive, cards, turns]) expect([0, 1]).toContain(part);
    }
    // A page counts in whole pixels, so a jump to a place can fall a little short of it.
    for (const place of places) expect(restAt(place - 0.0005)).toBe(place);
  });
});

describe('scroll motion', () => {
  const follow = (from: number, target: number, seconds: number, rate: number) => {
    let state = { units: from, velocity: 0 };
    const seen = [];
    for (let i = 0; i < Math.round(seconds * rate); i++) {
      state = advanceHomeScroll(state, target, 1 / rate, false);
      seen.push(state.units);
    }
    return seen;
  };

  it('follows the page without swinging past it, and comes to rest exactly there', () => {
    const seen = follow(2, 2.4, 2, 60);
    expect(Math.max(...seen)).toBe(2.4);
    expect(seen.at(-1)).toBe(2.4);
    seen.reduce((before, now) => (expect(now).toBeGreaterThanOrEqual(before), now));
  });

  it('moves alike at any frame rate', () => {
    const [slow, fast] = [30, 144].map((rate) => follow(5, 5.6, 0.25, rate).at(-1) ?? 0);
    expect(fast).toBeCloseTo(slow, 1);
  });

  it('plays a long way through at a limited speed, and jumps it with reduced motion', () => {
    let before = 0;
    for (const now of follow(0, 10, 3, 60)) {
      expect((now - before) * 60).toBeLessThanOrEqual(Math.max(2.4, (10 - before) * 3.6) + 1e-6);
      before = now;
    }
    expect(before).toBe(10);
    expect(advanceHomeScroll({ units: 0, velocity: 0 }, 10, 1 / 60, true)).toEqual({ units: 10, velocity: 0 });
  });
});
