import { describe, expect, it } from 'vitest';

import { unitsAt } from '@/lib/cinematic/score';
import { createDetent, type Push, reelTimeAt } from '@/pages/cinematic/home/reel/detent';
import { createRibbonMenu, openRibbonMenu, sheetTop, sheetUnrolled } from '@/pages/cinematic/home/skills/ribbon-menu';
import { createRibbons, crossings, hitRibbon, wordAt } from '@/pages/cinematic/home/skills/ribbon-paths';

describe('project reel', () => {
  const FRAME = 1 / 60;
  const units = (row: number) => unitsAt(reelTimeAt(row));
  /** Scroll to a place between the rows and wait there; returns where the reel stood, frame by frame. */
  const wait = (
    reel: ReturnType<typeof createDetent>,
    row: number,
    frames: number,
    start: number,
    push: Push = 'held'
  ) =>
    Array.from({ length: frames }, (_, i) =>
      reel.step(push, {
        t: reelTimeAt(row),
        now: start + i * 1000 * FRAME,
        dt: FRAME,
        targetUnits: units(row),
        scrollUnits: units(row) - 0.001,
        reducedMotion: false
      })
    );

  it('gives a little to the scroll and goes back, and clicks over past half-way', () => {
    const reel = createDetent();
    const little = wait(reel, 0.4, 90, 0);
    const most = Math.max(...little.map(({ index }) => index));
    expect(most).toBeGreaterThan(0.03);
    expect(most).toBeLessThan(0.1);
    // A scroll bar that is held is left where it is.
    expect(little.at(-1)).toMatchObject({ index: 0, moving: false, centre: null });
    expect(wait(reel, 0.6, 90, 2000).at(-1)?.index).toBe(1);
  });

  it('turns by one project for one push of a wheel, at once, and by more for a long one', () => {
    const reel = createDetent();
    wait(reel, 2, 90, 0, 'free');
    // One notch of 100 pixels.
    const pushed = wait(reel, 2.31, 30, 2000, 'free');
    expect(pushed[3].index).toBeGreaterThan(2.05);
    expect(pushed[3].centre).toBeNull();
    expect(pushed.find(({ centre }) => centre !== null)?.centre).toBe(3);
    expect(wait(reel, 3, 90, 4000, 'free').at(-1)).toMatchObject({ index: 3, moving: false, centre: null });
    const long = [3.2, 3.6, 4, 4.3].flatMap((row, i) => wait(reel, row, 4, 8000 + i * 70, 'free'));
    expect(long.at(-1)?.index).toBeGreaterThan(3.9);
    expect(wait(reel, 4.3, 30, 8300, 'free').find(({ centre }) => centre !== null)?.centre).toBe(5);
  });

  it('has what goes by with it go by smoothly, though the scroll is put in the middle in one frame', () => {
    const reel = createDetent();
    wait(reel, 2, 90, 0, 'free');
    const goesBy = (row: number, frames: number, start: number) =>
      wait(reel, row, frames, start, 'free').map(({ ahead }) => units(row) - 0.001 + ahead);
    const pushed = goesBy(2.31, 10, 2000);
    const way = [...pushed, ...goesBy(3, 60, 2000 + 10_000 * FRAME)];
    const most = Math.max(...way.slice(1).map((at, i) => Math.abs(at - way[i])));
    expect(most).toBeLessThan(0.15 * (units(3) - units(2)));
    expect(way.at(-1)).toBeCloseTo(units(3), 6);
  });

  it('turns back when the push turns back, puts a nudge right, and turns once for a whole page', () => {
    const reel = createDetent();
    wait(reel, 2, 90, 0, 'free');
    wait(reel, 2.3, 4, 2000, 'free');
    expect(wait(reel, 2.1, 30, 2070, 'free').at(-1)?.centre).toBe(2);
    expect(wait(createDetent(), 0.08, 30, 0, 'free').at(-1)?.centre).toBe(0);
    const paged = createDetent();
    wait(paged, 1, 90, 0, 'page');
    expect(wait(paged, 3.4, 30, 2000, 'page').at(-1)?.centre).toBe(2);
  });

  it('follows a hand, holds back past its ends, and turns where it is drawn or thrown', () => {
    const reel = createDetent();
    wait(reel, 2, 90, 0);
    reel.draw(0.4);
    expect(wait(reel, 2, 40, 2000).at(-1)?.index).toBeCloseTo(2.4, 2);
    // Let go at rest before half-way, it goes back.
    reel.letGo(0);
    expect(wait(reel, 2, 90, 3000).at(-1)).toMatchObject({ index: 2, moving: false, centre: null });
    // Thrown, it goes on, and asks for the scroll to be put there.
    reel.draw(0.2);
    wait(reel, 2, 20, 5000);
    reel.letGo(5);
    expect(wait(reel, 2, 1, 5400)[0].centre).toBe(3);
    expect(wait(reel, 3, 90, 5500).at(-1)).toMatchObject({ index: 3, moving: false, centre: null });
    reel.draw(-9);
    expect(wait(reel, 3, 90, 8000).at(-1)?.index).toBeGreaterThan(-0.45);
  });

  it('lets the scroll go where a key takes it past the reel', () => {
    const reel = createDetent();
    const after = unitsAt(12.4);
    const frames = Array.from({ length: 60 }, (_, i) =>
      reel.step('free', {
        t: reelTimeAt(0.3),
        now: i * 1000 * FRAME,
        dt: FRAME,
        targetUnits: after,
        scrollUnits: units(0.3),
        reducedMotion: false
      })
    );
    expect(frames.filter(({ centre }) => centre !== null)).toEqual([]);
    expect(frames.at(-1)?.index).toBeCloseTo(5, 1);
  });

  it('stands at a project at once after a jump, or with motion reduced', () => {
    const frame = { t: reelTimeAt(3), now: 0, dt: FRAME, targetUnits: units(3), scrollUnits: units(3) };
    expect(createDetent().step('held', { ...frame, reducedMotion: false }).index).toBeCloseTo(3, 9);
    expect(createDetent().step('held', { ...frame, scrollUnits: 0, reducedMotion: true }).index).toBeCloseTo(3, 9);
  });

  it('waits at the first project before the reel is there, and is at the last as it leaves', () => {
    const frame = { now: 0, dt: FRAME, targetUnits: units(3), scrollUnits: 10, reducedMotion: false };
    expect(createDetent().step('free', { ...frame, t: 8 }).index).toBe(0);
    expect(createDetent().step('free', { ...frame, t: 11.4 }).index).toBe(5);
  });
});

describe('skill ribbons', () => {
  it('keeps skills under the pointer while the project links expand near the lower edge', () => {
    const menu = createRibbonMenu(5);
    openRibbonMenu(menu, 1, { x: 300, y: 840 }, 100, 15, 0, 'pointer');
    const sheet = menu.sheets[1];
    const top = sheetTop(sheet, 100, 0);
    for (const height of [15, 42, 62, 0]) {
      expect(sheetTop(sheet, 100, height)).toBe(top);
      expect(sheet.center + sheet.height / 2).toBeLessThan(900);
    }
  });

  it('unrolls a list from the pointer outwards and leaves none of it behind', () => {
    const menu = createRibbonMenu(5);
    openRibbonMenu(menu, 1, { x: 300, y: 400 }, 100, 15, 0, 'pointer');
    const sheet = menu.sheets[1];
    sheet.open.value = 0.6;
    expect(sheetUnrolled(sheet, 300)).toBeGreaterThan(sheetUnrolled(sheet, 1300));
    sheet.open.value = 0;
    expect(sheetUnrolled(sheet, 300)).toBe(0);
    sheet.open.value = 1;
    for (const x of [-460, 300, 1900]) expect(sheetUnrolled(sheet, x)).toBeCloseTo(1, 5);
  });

  it('passes the upper ribbon in front where two cross, and points at that one', () => {
    const ribbons = createRibbons();
    const [interface_, , , , core] = ribbons;
    const [first] = crossings(interface_, core);
    // Interface lies high on the left, where Core has not come up yet.
    expect(first.aInFront).toBe(true);
    const at = Math.round(first.a);
    const point = { x: interface_.x[at], y: interface_.y[at] };
    expect(hitRibbon(ribbons, 15.3, point, () => false)?.index).toBe(0);
    expect(hitRibbon(ribbons, 15.3, point, (index) => index === 0)?.index).toBe(4);
    expect(hitRibbon(ribbons, 15.3, { x: 700, y: 30 }, () => false)).toBeNull();
  });

  it('finds the word under the pointer, or the nearest between two', () => {
    const words = [
      { from: 2, to: 10, isTag: true },
      { from: 14, to: 20, isTag: false }
    ];
    expect(wordAt(words, 5)).toBe(words[0]);
    expect(wordAt(words, 11.5)).toBe(words[0]);
    expect(wordAt(words, 13)).toBe(words[1]);
    expect(wordAt([], 13)).toBeNull();
  });
});
