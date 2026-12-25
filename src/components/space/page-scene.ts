import { useContext, useEffect } from 'react';

import { MotionContext } from '@/experience/experience-context';

import type { Turn } from './hang';

/** Something that hangs behind a page, beside a part of it. */
export interface Hanging {
  /** The part of the page it goes by with: an element's id. */
  readonly beside: string;
  /** Where it is seen as that part goes by: a share of the window across, and of the part down. */
  readonly at: readonly [across: number, down: number];
  /** How far behind the page it is, in the stage's units, less than 0. */
  readonly z: number;
  readonly turn: Turn;
  /** For a picture, which one, and how large it is seen, in the stage's units. Without it, it is a loose key. */
  readonly picture?: number;
  readonly size?: readonly [width: number, height: number];
  /** For a key, how large, and whether an arrow is printed on it. */
  readonly grown?: number;
  readonly arrow?: boolean;
}
export interface PageScene {
  readonly pictures: readonly string[];
  readonly hanging: readonly Hanging[];
}

const EMPTY: PageScene = { pictures: [], hanging: [] };
let current = EMPTY;
let changed: (() => void) | undefined;

/** The page in view says what hangs behind it; the animated version's layer draws it (page-space.ts). */
export function usePageScene(scene: PageScene) {
  const motion = useContext(MotionContext);
  useEffect(() => {
    if (!motion) return;
    current = scene;
    changed?.();
    return () => {
      if (current !== scene) return;
      current = EMPTY;
      changed?.();
    };
  }, [motion, scene]);
}

export const pageScene = () => current;
export function onPageScene(run: () => void) {
  changed = run;
  return () => {
    changed = undefined;
  };
}
