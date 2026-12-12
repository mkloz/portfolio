// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flyTitle } from '@/pages/cinematic/project/title-flight';

const box = { left: 10, top: 20, width: 200, height: 40 };

describe('title flight', () => {
  let frames: Map<number, FrameRequestCallback>;
  let now: number;
  let nextId: number;

  const step = (ms: number) => {
    now += ms;
    const due = [...frames.entries()];
    frames.clear();
    for (const [, callback] of due) callback(now);
  };

  beforeEach(() => {
    frames = new Map();
    now = 0;
    nextId = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++nextId, callback);
      return nextId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    // jsdom lays nothing out and has no range boxes; give the name's glyphs one to fly from and to.
    Range.prototype.getBoundingClientRect = () => DOMRect.fromRect({ x: 10, y: 20, width: 200, height: 40 });
  });

  afterEach(() => {
    delete (Range.prototype as Partial<Range>).getBoundingClientRect;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  const start = (onStep = vi.fn(), done = vi.fn()) => {
    const name = document.createElement('h1');
    const glyphs = document.createElement('span');
    glyphs.textContent = 'FINDAFEW';
    name.append(glyphs);
    document.body.append(name);
    const cancel = flyTitle(name, glyphs, box, { ...box, left: 400, width: 800 }, 1000, onStep, done);
    return { cancel, onStep, done };
  };

  it('runs one animation loop and lands once', () => {
    const { onStep, done } = start();
    expect(frames.size).toBe(1);
    for (let i = 0; i < 20; i++) {
      step(60);
      // Each frame asks for exactly one more until it lands.
      expect(frames.size).toBeLessThanOrEqual(1);
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(onStep.mock.calls.at(-1)?.[0].progress).toBe(1);
    expect(frames.size).toBe(0);
  });

  it('stops for good when cancelled, and takes its copy of the title away', () => {
    const { cancel, onStep, done } = start();
    step(100);
    const calls = onStep.mock.calls.length;
    cancel();
    expect(document.querySelector('.cin-pj-flight')).toBeNull();
    for (let i = 0; i < 20; i++) step(60);
    expect(onStep).toHaveBeenCalledTimes(calls);
    expect(done).not.toHaveBeenCalled();
  });
});
