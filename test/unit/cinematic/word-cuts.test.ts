// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createWordCuts, through } from '@/pages/cinematic/home/bridge/word-cuts';

describe('a stroke through a letter', () => {
  it('goes in on one side and out on the other', () => {
    expect(through({ x: 0, y: 50 }, { x: 200, y: 50 }, 50, 0, 100, 100)).toEqual([
      { x: 50, y: 50 },
      { x: 150, y: 50 }
    ]);
  });

  it('is none where it passes beside, or ends before', () => {
    expect(through({ x: 0, y: 150 }, { x: 200, y: 150 }, 50, 0, 100, 100)).toBeNull();
    expect(through({ x: 0, y: 50 }, { x: 40, y: 50 }, 50, 0, 100, 100)).toBeNull();
    expect(through({ x: 0, y: 0 }, { x: 60, y: 200 }, 50, 0, 100, 100)).toBeNull();
  });
});

describe('the cuts of a word', () => {
  const root = document.createElement('div');
  const all = vi.fn();
  const letters = Array.from('ABC', (char, i) => ({
    element: document.createElement('span'),
    char,
    left: 100 + 100 * i,
    width: 100
  }));
  const cuts = () => createWordCuts(root, () => ({ letters, floor: 400, capital: 300, inset: 20 }), all);
  /** Until nothing moves any more; the seconds it took. */
  const settle = (one: ReturnType<typeof cuts>) => {
    let frames = 0;
    while (one.step(1 / 60, () => 0) && frames < 600) frames++;
    return frames / 60;
  };
  beforeEach(() => {
    all.mockClear();
    root.replaceChildren();
    // jsdom has no animations.
    Element.prototype.animate = vi.fn(() => ({}) as Animation);
  });

  it('cuts a pressed letter in two, which close again', () => {
    const one = cuts();
    one.down({ x: 250, y: 250 });
    one.up();
    expect([0, 1, 2].map(one.cut)).toEqual([false, true, false]);
    expect(root.querySelectorAll('b')).toHaveLength(2);
    expect(settle(one)).toBeLessThan(3);
    expect(one.cut(1)).toBe(false);
    expect(root.querySelectorAll('b')).toHaveLength(0);
  });

  it('counts one stroke through all of them, and not two', () => {
    const one = cuts();
    one.down({ x: 40, y: 240 });
    one.move({ x: 250, y: 250 });
    one.up();
    one.down({ x: 250, y: 250 });
    one.move({ x: 460, y: 260 });
    one.up();
    expect(all).not.toHaveBeenCalled();
    settle(one);
    one.down({ x: 40, y: 240 });
    for (let x = 80; x <= 460; x += 20) one.move({ x, y: 240 });
    expect(all).toHaveBeenCalledOnce();
    expect(settle(one)).toBeLessThan(5);
  });

  it('shows by itself what can be done, and leaves nothing behind when the film goes on', () => {
    const one = cuts();
    one.show();
    expect([0, 1, 2].every(one.cut)).toBe(true);
    one.clear();
    expect([0, 1, 2].some(one.cut)).toBe(false);
    expect(root.querySelectorAll('b')).toHaveLength(0);
  });
});
