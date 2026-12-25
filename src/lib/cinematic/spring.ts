/**
 * Small springs for things that give and wobble: the drop of glass over the strips and the full stop once it is
 * kicked. Each step is cut into short ones, so a slow frame bends the motion no more than a quick one.
 */

const STEP = 1 / 240;

export interface Spring {
  value: number;
  speed: number;
}
export const spring = (value = 0): Spring => ({ value, speed: 0 });

/** Pull towards a target: `rate` is how quickly (radians a second), `damping` 1 for no overshoot, less for a wobble. */
export function pull(state: Spring, target: number, rate: number, damping: number, dt: number) {
  for (let left = dt; left > 0; left -= STEP) {
    const step = Math.min(STEP, left);
    state.speed += (rate * rate * (target - state.value) - 2 * damping * rate * state.speed) * step;
    state.value += state.speed * step;
  }
}

/** Whether it has come to rest within `slack` of its target; if so it is put exactly there. */
export function rested(state: Spring, target: number, slack: number) {
  if (Math.abs(state.value - target) > slack || Math.abs(state.speed) > slack * 12) return false;
  state.value = target;
  state.speed = 0;
  return true;
}

/**
 * How far a round thing is drawn out of round, and which way: two numbers instead of an amount and an angle, so it
 * can swing through round and out the other way, as a drop does, without the angle jumping.
 */
export interface Strain {
  readonly along: Spring;
  readonly across: Spring;
}
export const strain = (): Strain => ({ along: spring(), across: spring() });

/** Draw it out by `amount` along the direction (x, y), a unit vector; a negative amount flattens it against that. */
export const strainOf = (x: number, y: number, amount: number) =>
  [amount * (x * x - y * y), amount * 2 * x * y] as const;

/** The angle it is drawn out along, and how much longer and thinner it is there; its area stays the same. */
export function strainShape({ along, across }: Strain) {
  const amount = Math.hypot(along.value, across.value);
  return { angle: Math.atan2(across.value, along.value) / 2, long: Math.exp(amount), thin: Math.exp(-amount) };
}
