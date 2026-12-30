// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { letterTyped } from '@/lib/letter-typed';
import { createNameKeys } from '@/pages/cinematic/home/hero/name-keys';

const NAME = 'Mykhailo Kloz';

/** Types letters 100 ms apart; returns where each landed, and whether the last one completed a word. */
function type(keys: ReturnType<typeof createNameKeys>, letters: string, from = 0) {
  let done = false;
  const places = Array.from(letters, (letter, i) => {
    const index = keys.find(letter, from + i * 100);
    if (index >= 0) done = keys.press(index, from + i * 100, true);
    return index;
  });
  return { places, done };
}

describe('the name as a keyboard', () => {
  it('plays repeated letters from left to right and starts over at the end', () => {
    expect(type(createNameKeys(NAME), 'KKK').places).toEqual([2, 9, 2]);
    expect(type(createNameKeys(NAME), 'MYKHAILOKLOZ').places).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12]);
  });

  it('knows either word typed in order, and forgets one broken off', () => {
    expect(type(createNameKeys(NAME), 'KLOZ').done).toBe(true);
    expect(type(createNameKeys(NAME), 'HKLOZ').done).toBe(true);
    expect(type(createNameKeys(NAME), 'MYKHAILO').done).toBe(true);
    expect(type(createNameKeys(NAME), 'KLXOZ').done).toBe(false);
    const keys = createNameKeys(NAME);
    type(keys, 'KLO');
    expect(type(keys, 'Z', 10_000).done).toBe(false);
  });

  it('keeps the letters typed one after another together, across the space too', () => {
    const run = (letters: string, later = 0) => {
      const keys = createNameKeys(NAME);
      type(keys, letters);
      return keys.run(letters.length * 100 + later);
    };
    expect(run('MYK')).toEqual({ from: 0, to: 2 });
    expect(run('MYKHAILOKLOZ')).toEqual({ from: 0, to: 12 });
    // Alone it is the first K; with an L after it, the last name.
    expect(run('K')).toEqual({ from: 2, to: 2 });
    expect(run('KLO')).toEqual({ from: 9, to: 11 });
    expect(run('MYH')).toEqual({ from: 3, to: 3 });
    expect(run('MYX')).toBeNull();
    expect(run('MYK', 5000)).toBeNull();
  });

  it('dips, comes back and stops', () => {
    const keys = createNameKeys(NAME);
    keys.press(3, 0);
    keys.release(3);
    for (let now = 0; now < 80; now += 16) keys.step(now, 0.016, false);
    expect(keys.down(3)).toBeGreaterThan(0.9);
    let now = 80;
    while (keys.step(now, 0.016, false) && now < 5000) now += 16;
    expect(now).toBeLessThan(2500);
    expect(keys.down(3)).toBe(0);
  });
});

describe('a key press on the hero', () => {
  const press = (init: Partial<KeyboardEvent>) => ({ key: '', code: '', target: null, ...init }) as KeyboardEvent;

  it('is a letter only when the browser and the visitor have no other use for it', () => {
    expect(letterTyped(press({ key: 'm' }))).toBe('M');
    expect(letterTyped(press({ key: 'M', shiftKey: true }))).toBe('M');
    for (const key of [' ', 'Tab', 'ArrowDown', '/', '?', 'Enter', '1']) expect(letterTyped(press({ key }))).toBeNull();
    expect(letterTyped(press({ key: 'k', ctrlKey: true }))).toBeNull();
    expect(letterTyped(press({ key: 'k', metaKey: true }))).toBeNull();
    expect(letterTyped(press({ key: 'k', repeat: true }))).toBeNull();
    const field = document.createElement('input');
    expect(letterTyped(press({ key: 'k', target: field }))).toBeNull();
  });

  it('takes the key by its place on a keyboard set to another alphabet', () => {
    expect(letterTyped(press({ key: 'л', code: 'KeyK' }))).toBe('K');
  });
});
