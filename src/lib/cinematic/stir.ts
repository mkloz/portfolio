import { clamp, dampingFactor, smoothstep } from './easing';

/**
 * How far the light of a picture comes apart into its colours as it moves, as in a prism: not at all at rest, more the
 * quicker it goes, and together again soon after it stops.
 */

/** It comes apart at this rate, per second, and together at this one. */
const PARTS = 14;
const JOINS = 5;
/** Less than this cannot be seen. */
const SLACK = 0.004;

/** How quick something is, 0 to 1, between a speed that is as good as rest and one that is as quick as it counts. */
export const quickness = (speed: number, rest: number, quick: number) =>
  smoothstep(clamp((Math.abs(speed) - rest) / (quick - rest)));

export interface Stir {
  /** 0 at rest to 1. */
  readonly value: number;
  /** One frame on, with how quick it is now; true while there is something to see. */
  step(dt: number, quick: number): boolean;
  /** It lies still at once: out of sight, or with motion reduced. */
  still(): void;
}

export function createStir(): Stir {
  let value = 0;
  return {
    get value() {
      return value;
    },
    step(dt, quick) {
      value += (quick - value) * dampingFactor(dt, quick > value ? PARTS : JOINS);
      if (Math.abs(quick - value) < SLACK) value = quick;
      return value > 0;
    },
    still() {
      value = 0;
    }
  };
}
