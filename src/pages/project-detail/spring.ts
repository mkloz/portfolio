/** How a thing with some weight comes to rest: a critically damped spring, which never swings past its place. */
export interface Motion {
  /** Distance from the place of rest, in pixels. */
  readonly x: number;
  /** Pixels per second. */
  readonly v: number;
}

export const REST: Motion = { x: 0, v: 0 };

export const springAt = ({ x, v }: Motion, seconds: number, stiffness: number): Motion => {
  const push = v + stiffness * x;
  const fade = Math.exp(-stiffness * seconds);
  return { x: (x + push * seconds) * fade, v: (v - stiffness * push * seconds) * fade };
};

/** The whole way to rest, as places one frame apart. */
export function springPath(from: Motion, stiffness: number, step = 1 / 60) {
  const path = [from.x];
  for (let i = 1; i < 90; i++) {
    const { x, v } = springAt(from, i * step, stiffness);
    if (Math.abs(x) < 0.5 && Math.abs(v) < 20) break;
    path.push(x);
  }
  path.push(0);
  return { path, duration: (path.length - 1) * step * 1000 };
}
