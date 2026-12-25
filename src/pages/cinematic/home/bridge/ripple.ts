import type { Point } from '@/lib/cinematic/types';

import { type Wave, waveAt } from './wave';

/** A word that is pressed sends a wave out as the drop did, a smaller and quicker one: in seconds. */
const LASTS = 1.5;
/** How far it moves things, beside the drop's. */
export const RIPPLE_SHARE = 0.75;

export function createRipple() {
  let from: Point | null = null;
  let seconds = 0;
  return {
    start(at: Point) {
      from = at;
      seconds = 0;
    },
    stop() {
      from = null;
    },
    /** A frame on: the wave as it is now, or null when there is none. */
    step(dt: number): { readonly wave: Wave; readonly from: Point } | null {
      if (!from) return null;
      seconds += dt;
      if (seconds < LASTS) return { wave: waveAt(seconds / LASTS, from), from };
      from = null;
      return null;
    }
  };
}
export type Ripple = NonNullable<ReturnType<ReturnType<typeof createRipple>['step']>>;
