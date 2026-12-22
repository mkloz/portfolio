import { describe, expect, it } from 'vitest';

import { createReelPosition } from '@/pages/cinematic/home/reel/geometry';
import { createRibbonMenu, menuPosition, openRibbonMenu } from '@/pages/cinematic/home/skills/ribbon-menu';

describe('project reel', () => {
  const frame = { targetUnits: 18, scrollUnits: 18, now: 0, dt: 1 / 60, reducedMotion: false };

  it('settles the picture and counter together without consuming subsequent small scrolls', () => {
    const paint = createReelPosition();
    expect(paint(1.43, true, frame)).toEqual({ index: 1.43, moving: true });
    expect(paint(1.43, true, { ...frame, now: 150 }).index).toBe(1.43);
    for (let i = 0; i < 60; i++) paint(1.43, true, { ...frame, now: 160 + i * 16 });
    expect(paint(1.43, true, { ...frame, now: 1200 })).toEqual({ index: 1, moving: false });
    const moved = { ...frame, targetUnits: 18.04, scrollUnits: 18.04, now: 1220 };
    expect(paint(1.56, true, moved).index).toBeGreaterThan(1);
    for (let i = 0; i < 60; i++) paint(1.56, true, { ...moved, now: 1400 + i * 16 });
    expect(paint(1.56, true, { ...moved, now: 2500 })).toEqual({ index: 2, moving: false });
    expect(paint(5, false, moved)).toEqual({ index: 5, moving: false });
  });

  it('respects reduced motion and leaves both handoffs alone', () => {
    const paint = createReelPosition();
    expect(paint(1.6, true, { ...frame, reducedMotion: true })).toEqual({ index: 2, moving: false });
    expect(paint(0, false, frame)).toEqual({ index: 0, moving: false });
  });
});

it('keeps skills under the pointer while the project links expand near the lower edge', () => {
  const menu = createRibbonMenu();
  openRibbonMenu(menu, 1, 840, 100, 15, 0, 'hover');
  const top = menuPosition(menu, 100, 0);
  for (const height of [15, 42, 62, 0]) {
    expect(menuPosition(menu, 100, height)).toBe(top);
    expect(menu.center + menu.height / 2).toBeLessThan(900);
  }
});
