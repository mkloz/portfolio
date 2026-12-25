// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rollOnHover, rollWords } from '@/components/motion/roll-hover';

/** A link of ten letters, 100 pixels wide, whose roll ends when `finish` is called. */
function link() {
  document.body.innerHTML = `<a href="#"><span class="roll" data-roll-hover>${'<i></i>'.repeat(10)}<b></b></span></a>`;
  const [control, word] = [document.querySelector('a')!, document.querySelector<HTMLElement>('.roll')!];
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  word.getBoundingClientRect = () => ({ left: 200, width: 100 }) as DOMRect;
  word.getAnimations = vi.fn(() => [{ finished }] as unknown as Animation[]);
  return { control, word, finish };
}

describe('the roll of a word', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('starts at the letter that was touched, and at the first one for the keyboard', () => {
    const { control, word } = link();
    rollWords(control, 250);
    expect(word.style.getPropertyValue('--from')).toBe('4.5');
    delete word.dataset.rolling;
    rollWords(control);
    expect(word.style.getPropertyValue('--from')).toBe('0.0');
  });

  it('is finished once it has begun, whatever the pointer does, and only then plays again', async () => {
    const { control, word, finish } = link();
    rollWords(control, 200);
    rollWords(control, 300);
    expect(word.getAnimations).toHaveBeenCalledOnce();
    expect(word.style.getPropertyValue('--from')).toBe('0.0');
    finish();
    await vi.waitFor(() => expect(word.dataset.rolling).toBeUndefined());
    rollWords(control, 300);
    expect(word.style.getPropertyValue('--from')).toBe('9.0');
  });

  it('answers a mouse that comes onto the link, not one that moves within it, and not a finger', () => {
    rollOnHover();
    const { control, word } = link();
    const over = (init: MouseEventInit & { pointerType: string }) => {
      const event = new MouseEvent('pointerover', { bubbles: true, clientX: 210, ...init });
      Object.defineProperty(event, 'pointerType', { value: init.pointerType });
      word.dispatchEvent(event);
      const rolled = word.dataset.rolling !== undefined;
      delete word.dataset.rolling;
      return rolled;
    };
    expect(over({ pointerType: 'touch' })).toBe(false);
    expect(over({ pointerType: 'mouse', relatedTarget: control })).toBe(false);
    expect(over({ pointerType: 'mouse', relatedTarget: document.body })).toBe(true);
  });
});
