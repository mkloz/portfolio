import { clamp } from '@/lib/cinematic/easing';
import { createPulled } from '@/lib/cinematic/pulled';
import type { Point } from '@/lib/cinematic/types';

/** The stack can be turned by hand: degrees for each pixel drawn across, and up. */
const TURNS = 0.16;
const TILTS = 0.1;
/** How far it goes each way before it holds back, and how much farther it then gives at most. Past this the sheets would
 * show the sides that they do not have. */
const TURN_ROOM = [-30, 27] as const;
const TILT_ROOM = [-24, 13] as const;
const GIVES = 9;
const STIFF = 24;
/** The fastest it can be let go, in degrees a second, and how it swings back. */
const SPUN = 150;
const SWINGS = [5.5, 0.5] as const;

const within = (value: number, [least, most]: readonly [number, number]) => {
  const over = value - clamp(value, least, most);
  return value - over + (Math.sign(over) * GIVES * Math.abs(over)) / (Math.abs(over) + STIFF);
};
const spun = (speed: number) => clamp(speed, -SPUN, SPUN);

/** How far the visitor has turned the stack from where it stands, in degrees: `x` round, `y` up. */
export function createStackTurn() {
  const { at, step, hold, release } = createPulled(SWINGS, 0.02);
  return {
    at,
    step,
    /** The hand has moved this far, in the window's pixels, since it took the stack at `from`. */
    draw: (from: Point, by: Point) =>
      hold({ x: within(from.x - by.x * TURNS, TURN_ROOM), y: within(from.y - by.y * TILTS, TILT_ROOM) }),
    letGo: (speed: Point = { x: 0, y: 0 }) => release({ x: spun(-speed.x * TURNS), y: spun(-speed.y * TILTS) })
  };
}
