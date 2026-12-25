import { lerp } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

/** How a project's picture hangs in the film: where, how it is turned, and how soft it is. Lengths are in stage units. */

/** How far the eye is from the stage, and the point it looks at. */
export const EYE = 1200;
export const CENTRE: Point = { x: 720, y: 450 };

export interface Place {
  /** Its middle on the stage, and how wide it looks there before it is turned. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly z: number;
  /** Its own directions across and down, in space: x right, y down, z to the eye. */
  readonly across: Vector;
  readonly down: Vector;
  /** How far it is drawn out, in stage units, and how far out of focus it is. */
  readonly smear: Point;
  readonly blur: number;
  readonly shown: number;
  /** How it is turned: about its level axis, its upright one, and in its own plane, in radians. */
  readonly turn: Turn;
}
export interface Turn {
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
}
type Vector = readonly [x: number, y: number, z: number];

/** How much larger a thing at this distance looks than on the glass. */
export const nearness = (z: number) => EYE / Math.max(EYE - z, 1);

/** The directions across and down a card that is rolled in its own plane, then turned to one side and tipped. */
export function turned({ pitch, yaw, roll }: Turn): Pick<Place, 'across' | 'down' | 'turn'> {
  const [sp, cp, sy, cy, sr, cr] = [pitch, yaw, roll].flatMap((angle) => [Math.sin(angle), Math.cos(angle)]);
  const level: Vector = [cy, 0, -sy];
  const upright: Vector = [-sy * sp, cp, -cy * sp];
  const mix = (a: number, b: number): Vector => [
    a * level[0] + b * upright[0],
    a * level[1] + b * upright[1],
    a * level[2] + b * upright[2]
  ];
  return { across: mix(cr, sr), down: mix(-sr, cr), turn: { pitch, yaw, roll } };
}

/** Between two places. It grows by as much of itself all the way. */
export function between(from: Place, to: Place, share: number): Place {
  const width = Math.exp(lerp(Math.log(from.width), Math.log(to.width), share));
  return {
    x: lerp(from.x, to.x, share),
    y: lerp(from.y, to.y, share),
    z: lerp(from.z, to.z, share),
    width,
    height: width * lerp(from.height / from.width, to.height / to.width, share),
    ...turned({
      pitch: lerp(from.turn.pitch, to.turn.pitch, share),
      yaw: lerp(from.turn.yaw, to.turn.yaw, share),
      roll: lerp(from.turn.roll, to.turn.roll, share)
    }),
    smear: { x: lerp(from.smear.x, to.smear.x, share), y: lerp(from.smear.y, to.smear.y, share) },
    blur: lerp(from.blur, to.blur, share),
    shown: lerp(from.shown, to.shown, share)
  };
}

/** Where a point of the stage falls on a card, from its middle in the card's own units; null beside it. */
export function touchPoint(place: Place, point: Point): Point | null {
  const { across, down } = place;
  const near = nearness(place.z);
  const middle: Vector = [(place.x - CENTRE.x) / near, (place.y - CENTRE.y) / near, place.z];
  const facing: Vector = [
    across[1] * down[2] - across[2] * down[1],
    across[2] * down[0] - across[0] * down[2],
    across[0] * down[1] - across[1] * down[0]
  ];
  const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // From the eye through the point on the glass, to the plane the card lies in.
  const ray: Vector = [point.x - CENTRE.x, point.y - CENTRE.y, -EYE];
  const towards = dot(ray, facing);
  if (Math.abs(towards) < 1e-6) return null;
  const far = dot([middle[0], middle[1], middle[2] - EYE], facing) / towards;
  if (far <= 0) return null;
  const at: Vector = [ray[0] * far - middle[0], ray[1] * far - middle[1], EYE + ray[2] * far - middle[2]];
  const x = dot(at, across) * near;
  const y = dot(at, down) * near;
  return Math.abs(x) <= place.width / 2 && Math.abs(y) <= place.height / 2 ? { x, y } : null;
}

const SHUTTER = 0.03;
const STILL_SPEED = 90;
const LONGEST = 170;
/** How far a thing that moves this fast is drawn out: nothing for a drift, and no more than so far for a throw. */
export function smearOf(speed: Point): Point {
  const fast = Math.hypot(speed.x, speed.y);
  if (fast <= STILL_SPEED) return { x: 0, y: 0 };
  const length = LONGEST * (1 - Math.exp((-(fast - STILL_SPEED) * SHUTTER) / LONGEST));
  return { x: (speed.x / fast) * length, y: (speed.y / fast) * length };
}
