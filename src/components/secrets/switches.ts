import { useSyncExternalStore } from 'react';

import type { Point } from '@/lib/cinematic/types';
import { askedFor, type SecretId } from '@/lib/secrets';

/** A small on and off that the footers, the caption and the effects share without loading one another. */
const createSwitch = () => {
  let on = false;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const get = () => on;
  return {
    get,
    set(next: boolean) {
      if (on === next) return;
      on = next;
      for (const listener of listeners) listener();
    },
    use: () => useSyncExternalStore(subscribe, get, () => false)
  };
};

/** The site is showing as its negative. */
export const negative = createSwitch();
/** It is raining. */
export const raining = createSwitch();
/** The mark is out drifting, as nobody is using the film. */
export const idling = createSwitch();

/** The film's side menu has asked for the list of things to find, which opens once its footer is there. */
export const listAsked = createSwitch();

const NEGATIVE_KEY = 'mk-negative';

/** The negative stays on for the visit, so a page opened by its address comes up as one too. */
export const negativeKept = () => {
  try {
    return window.sessionStorage.getItem(NEGATIVE_KEY) === 'on';
  } catch {
    return false;
  }
};

export const keepNegative = (on: boolean) => {
  try {
    if (on) window.sessionStorage.setItem(NEGATIVE_KEY, 'on');
    else window.sessionStorage.removeItem(NEGATIVE_KEY);
  } catch {
    // Without storage it lasts until the page is loaded again.
  }
};

/** What this page was opened to show, once: the address is an ordinary one again afterwards. */
export const takeAsked = (): SecretId | undefined => {
  const { hash, pathname, search } = window.location;
  const id = askedFor(hash);
  if (id) window.history.replaceState(window.history.state, '', pathname + search);
  return id;
};

/** Where a press landed: the pointer, or the middle of the control when it was pressed from the keyboard. */
export const pressPoint = (event: {
  readonly detail: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget: Element;
}): Point => {
  if (event.detail !== 0) return { x: event.clientX, y: event.clientY };
  const box = event.currentTarget.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The version on screen: the film and the pages it opens, or the simple one. */
export const currentVersion = (): 'film' | 'simple' => {
  const { experience, version } = document.documentElement.dataset;
  return experience === 'cinematic' || version === 'motion' ? 'film' : 'simple';
};

/** A mouse stands for a keyboard: a phone is not asked for what needs one. */
export const hasKeyboard = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
