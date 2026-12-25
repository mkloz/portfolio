import { dampingFactor, lerp } from './easing';
import { pull, rested, spring } from './spring';
import type { Point } from './types';

/** How closely a thing follows the hand that holds it, per second. */
const HAND = 28;

/** Something that hangs in its place, can be drawn away from it by hand, and swings back once it is let go. */
export function createPulled([rate, damping]: readonly [rate: number, damping: number], slack: number) {
  const x = spring();
  const y = spring();
  let hand: Point | null = null;
  return {
    /** How far from its place it is. */
    at: (): Point => ({ x: x.value, y: y.value }),
    /** The hand has it this far from its place. */
    hold(to: Point) {
      hand = to;
    },
    /** Let go, this fast. */
    release(speed: Point) {
      hand = null;
      x.speed = speed.x;
      y.speed = speed.y;
    },
    /** A frame on; true while it moves. */
    step(dt: number, reducedMotion: boolean) {
      let moving = false;
      for (const [part, to] of [
        [x, hand?.x ?? 0],
        [y, hand?.y ?? 0]
      ] as const) {
        if (rested(part, to, slack)) continue;
        moving = true;
        if (reducedMotion) Object.assign(part, { value: to, speed: 0 });
        else if (hand) Object.assign(part, { value: lerp(part.value, to, dampingFactor(dt, HAND)), speed: 0 });
        else pull(part, to, rate, damping, dt);
      }
      return moving;
    }
  };
}
