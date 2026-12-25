// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { onGrab } from '@/lib/cinematic/grab';

let stop = () => undefined as void;
afterEach(() => stop());

const fire = (type: string, x: number, y: number, at: number, extra: object = {}) => {
  const event = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true, ...extra });
  Object.defineProperties(event, { timeStamp: { value: at }, pointerType: { value: 'mouse' } });
  document.body.dispatchEvent(event);
  return event;
};

const grab = (taken: string | null = 'table') => {
  const hands = { take: vi.fn(() => taken), move: vi.fn(), drop: vi.fn(), press: vi.fn(), end: vi.fn() };
  stop = onGrab(hands);
  return hands;
};

describe('taking things with the mouse', () => {
  it('leaves a press that does not move a click', () => {
    const { move, drop, press, end } = grab();
    fire('pointerdown', 100, 100, 0);
    fire('pointermove', 103, 102, 10);
    fire('pointerup', 103, 102, 20);
    expect(move).not.toHaveBeenCalled();
    expect(drop).not.toHaveBeenCalled();
    expect(press).toHaveBeenCalledWith('table');
    expect(end).toHaveBeenCalledTimes(1);
    expect(fire('click', 103, 102, 21).defaultPrevented).toBe(false);
  });

  it('says how far it has been drawn and how fast it was let go, and swallows the click', () => {
    const { move, drop } = grab();
    fire('pointerdown', 100, 100, 0);
    fire('pointermove', 120, 100, 20);
    fire('pointermove', 140, 100, 40);
    expect(move).toHaveBeenLastCalledWith('table', { x: 40, y: 0 });
    fire('pointerup', 140, 100, 45);
    expect(drop).toHaveBeenCalledWith('table', { x: 40, y: 0 }, { x: 1000, y: 0 });
    expect(fire('click', 140, 100, 46).defaultPrevented).toBe(true);
    expect(fire('click', 140, 100, 90).defaultPrevented).toBe(false);
  });

  it('puts down what was held still, and what the window takes away', () => {
    const { drop } = grab();
    fire('pointerdown', 0, 0, 0);
    fire('pointermove', 50, 0, 20);
    fire('pointerup', 50, 0, 400);
    expect(drop).toHaveBeenLastCalledWith('table', { x: 50, y: 0 }, { x: 0, y: 0 });
    fire('pointerdown', 0, 0, 500);
    fire('pointermove', 0, 60, 520);
    window.dispatchEvent(new Event('blur'));
    expect(drop).toHaveBeenLastCalledWith('table', { x: 0, y: 60 }, { x: 0, y: 0 });
  });

  it('keeps the page from selecting its text or dragging its pictures while it holds something', () => {
    grab();
    expect(fire('mousedown', 0, 0, 0).defaultPrevented).toBe(false);
    fire('pointerdown', 0, 0, 1);
    expect(fire('mousedown', 0, 0, 2).defaultPrevented).toBe(true);
    expect(fire('dragstart', 0, 0, 3).defaultPrevented).toBe(true);
  });

  it('takes nothing where there is nothing to take', () => {
    const { move } = grab(null);
    fire('pointerdown', 0, 0, 0);
    fire('pointermove', 50, 50, 20);
    expect(move).not.toHaveBeenCalled();
  });
});
