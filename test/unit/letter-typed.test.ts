// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { letterTyped } from '@/lib/letter-typed';

describe('a key press on the page', () => {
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
