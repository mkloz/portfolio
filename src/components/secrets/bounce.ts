import type { Point } from '@/lib/cinematic/types';

// The drifting mark's path. It only ever goes straight and bounces off the edges, as the old logo did; what is chosen
// is the way it sets off. Every wall unfolded into a plane, the corners are a grid of points, and the mark is sent at
// one that lies a good while and several bounces away.

/** The room the mark's own corner can move in: the window without the mark's size. */
export interface Room {
  readonly width: number;
  readonly height: number;
}

export interface Drift {
  readonly at: Point;
  /** Pixels a second, each way. */
  readonly velocity: Point;
}

export interface Leg extends Drift {
  readonly seconds: number;
  /** Both edges at once. */
  readonly corner: boolean;
}

/** It crosses the room from corner to corner in about this long, whatever its size. */
const CROSSING_S = 9.5;
/** When it should arrive in a corner: long enough to be hoped for, and within the first minute. */
const CORNER_S = 34;
const CORNER_LATEST_S = 52;
const CORNER_EARLIEST_S = 20;
const CORNER_BOUNCES = 3;
const FURTHEST = 9;
/** Arriving at the second edge within this many pixels of the first is a corner. */
const CORNER_PX = 0.75;

export const driftSpeed = ({ width, height }: Room) => Math.hypot(width, height) / CROSSING_S;

/** Set off from a point, left or right and up or down as told, so that it comes to a corner. */
export function aimAtCorner(at: Point, room: Room, heading: Point): Drift {
  const speed = driftSpeed(room);
  const firstX = heading.x > 0 ? room.width - at.x : at.x;
  const firstY = heading.y > 0 ? room.height - at.y : at.y;
  let best: { across: number; down: number; miss: number } | undefined;
  for (let i = 0; i <= FURTHEST; i++) {
    for (let j = 0; j <= FURTHEST; j++) {
      const across = firstX + i * room.width;
      const down = firstY + j * room.height;
      const seconds = Math.hypot(across, down) / speed;
      const late = seconds > CORNER_LATEST_S || seconds < CORNER_EARLIEST_S || i + j < CORNER_BOUNCES;
      // Setting off from a corner, the way to a far one can lead through a nearer one.
      const passes = Array.from({ length: i }, (_, a) => ((firstX + a * room.width) * down) / across - firstY).some(
        (short) => short > -CORNER_PX && Math.abs(short / room.height - Math.round(short / room.height)) < 0.004
      );
      // Neither flat nor steep: near half way between the two it covers the whole window.
      const slant = Math.abs(Math.atan2(down, across) / (Math.PI / 4) - 1);
      const miss = Math.abs(seconds - CORNER_S) / CORNER_S + 1.4 * slant + (late || passes ? 10 : 0);
      if (!best || miss < best.miss) best = { across, down, miss };
    }
  }
  const { across, down } = best ?? { across: 1, down: 1 };
  const far = Math.hypot(across, down) || 1;
  return {
    at,
    velocity: { x: (Math.sign(heading.x) * speed * across) / far, y: (Math.sign(heading.y) * speed * down) / far }
  };
}

/** Straight on to the next edge: where it touches, when, and how it leaves. */
export function nextLeg({ at, velocity }: Drift, room: Room): Leg {
  const wallX = velocity.x > 0 ? room.width : 0;
  const wallY = velocity.y > 0 ? room.height : 0;
  const tx = velocity.x ? Math.max(0, (wallX - at.x) / velocity.x) : Infinity;
  const ty = velocity.y ? Math.max(0, (wallY - at.y) / velocity.y) : Infinity;
  const seconds = Math.min(tx, ty);
  const speed = Math.hypot(velocity.x, velocity.y);
  const corner = Math.abs(tx - ty) * speed < CORNER_PX;
  const hitsX = corner || tx < ty;
  const hitsY = corner || ty < tx;
  return {
    seconds,
    corner,
    at: { x: hitsX ? wallX : at.x + velocity.x * seconds, y: hitsY ? wallY : at.y + velocity.y * seconds },
    velocity: { x: hitsX ? -velocity.x : velocity.x, y: hitsY ? -velocity.y : velocity.y }
  };
}
