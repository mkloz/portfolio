/**
 * A ribbon is stretched like a string. The pointer catches it and draws it along; past the ribbon's edge it slips off,
 * and the ribbon springs back and rings: the wave runs out to both sides from where it was plucked, and dies down.
 */

/** How quickly a wave runs along it, in stage units a second; how strongly each part is drawn back to its place, and
 * how quickly it dies down, both per second. */
const RUN = 1150;
const BACK = 16;
const DAMPING = 2.4;
/** Caught, it is drawn out over about this far each way, in stage units. */
const GRIP = 74;
/** It goes with the pointer this much of the way: the rest of it the pointer slides across the ribbon. */
export const GIVE = 0.38;
/** The furthest it can be drawn or thrown, in stage units, and below what nobody sees it move. */
const MOST = 58;
const UNSEEN = 0.08;
/** The longest frame it is worked out for, in seconds. */
const LONGEST = 0.05;

export interface RibbonString {
  /** How far each step is from its place now, down is positive. */
  readonly off: Float32Array;
  /** Draw it out by `by` at a step, for as long as it is held. */
  hold(at: number, by: number): void;
  /** Let it go where it is. */
  release(): void;
  /** Throw it at a step, at this speed in stage units a second. */
  pluck(at: number, speed: number): void;
  /** One frame on; true while it moves. */
  step(dt: number): boolean;
  still(): void;
}

export function createString(count: number, spacing: number): RibbonString {
  const off = new Float32Array(count);
  const speed = new Float32Array(count);
  const reach = Math.ceil((3 * GRIP) / spacing);
  // A wave may not run further than one step of the string in one step of time.
  const longest = (0.8 * spacing) / RUN;
  let held: { at: number; by: number } | null = null;
  let ringing = false;
  const round = (at: number, each: (i: number, share: number) => void) => {
    for (let i = Math.max(1, Math.floor(at) - reach); i <= Math.min(count - 2, Math.ceil(at) + reach); i++)
      each(i, Math.exp(-(((i - at) * spacing) ** 2) / (2 * GRIP ** 2)));
  };
  const limit = (value: number, most: number) => Math.max(-most, Math.min(most, value));
  return {
    off,
    hold(at, by) {
      held = { at, by: limit(by, MOST) };
      ringing = true;
    },
    release() {
      held = null;
    },
    pluck(at, by) {
      round(at, (i, share) => (speed[i] += limit(by, MOST * BACK) * share));
      ringing = true;
    },
    step(dt) {
      if (!ringing || dt <= 0) return ringing;
      const time = Math.min(dt, LONGEST);
      const steps = Math.ceil(time / longest);
      const h = time / steps;
      const pull = (RUN / spacing) ** 2 * h;
      const back = BACK ** 2 * h;
      const keep = Math.exp(-DAMPING * h);
      for (let n = 0; n < steps; n++) {
        for (let i = 1; i < count - 1; i++)
          speed[i] = (speed[i] + pull * (off[i - 1] - 2 * off[i] + off[i + 1]) - back * off[i]) * keep;
        for (let i = 1; i < count - 1; i++) off[i] += speed[i] * h;
        if (!held) continue;
        // It goes to the pointer at once where it is held, and less and less further out.
        const { at, by } = held;
        round(at, (i, share) => {
          const grip = share ** 6 * 0.35;
          speed[i] *= 1 - grip;
          off[i] += (by * share - off[i]) * grip;
        });
      }
      let most = 0;
      for (let i = 0; i < count; i++) most = Math.max(most, Math.abs(off[i]), Math.abs(speed[i]) / BACK);
      if (!held && most < UNSEEN) this.still();
      return ringing;
    },
    still() {
      off.fill(0);
      speed.fill(0);
      held = null;
      ringing = false;
    }
  };
}
