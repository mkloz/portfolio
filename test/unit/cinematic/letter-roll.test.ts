import { describe, expect, it, vi } from 'vitest';

import { stepIn, stepOut, stepSettle } from '@/lib/cinematic/letter-roll';

/** A letter that records the animations asked of it and the ones cancelled. */
function letter() {
  const running = [{ cancel: vi.fn() }];
  return {
    running,
    getAnimations: vi.fn(() => running),
    animate: vi.fn((keyframes: Keyframe[], options: KeyframeAnimationOptions) => ({ keyframes, options }))
  };
}
const asLetters = (letters: ReturnType<typeof letter>[]) => letters as unknown as HTMLElement[];

describe('the letter step', () => {
  it('steps each letter up from the line below, one after another, waiting out of sight', () => {
    const letters = [letter(), letter(), letter()];
    const animations = stepIn(asLetters(letters), { delay: 100, stagger: 45, duration: 760 });
    expect(animations).toHaveLength(3);
    for (const [i, { animate, running }] of letters.entries()) {
      expect(running[0].cancel).toHaveBeenCalledOnce();
      const [keyframes, options] = animate.mock.calls[0];
      expect(keyframes).toEqual([{ transform: 'translateY(calc(1lh + 0.3em))' }, { transform: 'none' }]);
      expect(options).toMatchObject({ duration: 760, delay: 100 + i * 45, fill: 'backwards' });
    }
  });

  it('uses its own pace when given none', () => {
    const letters = [letter(), letter()];
    stepIn(asLetters(letters));
    expect(letters[1].animate.mock.calls[0][1]).toMatchObject({ duration: 700, delay: 34 });
    stepOut(asLetters(letters));
    expect(letters[1].animate.mock.calls[1][1]).toMatchObject({ duration: 460, delay: 22, fill: 'forwards' });
  });

  it('steps letters on up and out, and holds them there', () => {
    const letters = [letter(), letter()];
    stepOut(asLetters(letters), { stagger: 30, duration: 400 });
    const [keyframes, options] = letters[1].animate.mock.calls[0];
    expect(keyframes).toEqual([{ transform: 'none' }, { transform: 'translateY(calc(-1 * calc(1lh + 0.3em)))' }]);
    expect(options).toMatchObject({ duration: 400, delay: 30, fill: 'forwards' });
  });

  it('settles letters in place at once by cancelling what is running', () => {
    const letters = [letter(), letter()];
    stepSettle(asLetters(letters));
    for (const { animate, running } of letters) {
      expect(running[0].cancel).toHaveBeenCalledOnce();
      expect(animate).not.toHaveBeenCalled();
    }
  });
});
