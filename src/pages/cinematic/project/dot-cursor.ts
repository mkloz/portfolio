import { advanceCursor } from '@/lib/cinematic/cursor-spring';
import type { Point } from '@/lib/cinematic/types';

// The few dots of the cursor: their follow rates, offsets from the pointer and radii.
const DOT_RATE = [30, 16, 11, 8];
const DOT_OFFSET = [
  [0, 0],
  [11, -7],
  [6, 10],
  [-9, 8]
] as const;
export const DOT_RADIUS = [3.4, 2.2, 2.6, 1.8];
const DOT_SPREAD_OVER_LINKS = 1.9;

export interface DotCursor {
  /** The pointer, in client pixels; null until it has moved over the page. */
  at: Point | null;
  /** Over a link or button the dots spread out. */
  wide: boolean;
  readonly dots: { x: number; y: number }[];
}

export const createDotCursor = (): DotCursor => ({
  at: null,
  wide: false,
  dots: DOT_RATE.map(() => ({ x: -50, y: -50 }))
});

/** Put every dot at one point, as when the page opens under the pointer. */
export function placeDotCursor(cursor: DotCursor, at: Point) {
  cursor.at = at;
  for (const dot of cursor.dots) Object.assign(dot, at);
}

/** Move each dot towards its place around the pointer; returns whether any is still moving. */
export function stepDotCursor(cursor: DotCursor, dt: number, elements: readonly (HTMLElement | null)[]): boolean {
  const at = cursor.at;
  if (!at) return false;
  let moving = false;
  cursor.dots.forEach((dot, i) => {
    const spread = cursor.wide ? DOT_SPREAD_OVER_LINKS : 1;
    const target = { x: at.x + DOT_OFFSET[i][0] * spread, y: at.y + DOT_OFFSET[i][1] * spread };
    const next = advanceCursor(dot, target, dt, DOT_RATE[i]);
    dot.x = next.x;
    dot.y = next.y;
    if (Math.abs(target.x - dot.x) + Math.abs(target.y - dot.y) > 0.3) moving = true;
    const element = elements[i];
    if (element) element.style.transform = `translate(${dot.x.toFixed(1)}px,${dot.y.toFixed(1)}px)`;
  });
  return moving;
}
