import { useSyncExternalStore } from 'react';

import type { Point } from '@/lib/cinematic/types';
import { askedFor, type SecretId } from '@/lib/secrets';
import { readStored, writeStored } from '@/lib/storage';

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

/** The list is open in the corner of the window (corner.tsx). */
export const cornerOpen = createSwitch();
/** The footer is on screen, which counts them itself: the corner leaves it to that. */
export const footCounts = createSwitch();

export type Place = string | (() => void);
export type Places = Partial<Record<SecretId, Place>>;
/** Where things are on the page that is open, told by the page itself: a way to go there, or another page; and what it
 * does before another page opens. */
export const pagePlaces: { current: Places; leave?: () => void } = { current: {} };

const NEGATIVE_KEY = 'mk-negative';

/** The negative stays on for the visit, so a page opened by its address comes up as one too. */
export const negativeKept = () => readStored('session', NEGATIVE_KEY) === 'on';
export const keepNegative = (on: boolean) => writeStored('session', NEGATIVE_KEY, on ? 'on' : null);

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

/** The version on screen: the film and the pages it opens, or the simple one. */
export const currentVersion = (): 'film' | 'simple' => {
  const { experience, version } = document.documentElement.dataset;
  return experience === 'cinematic' || version === 'motion' ? 'film' : 'simple';
};
