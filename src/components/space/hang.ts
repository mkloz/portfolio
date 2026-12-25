import { clamp, lerp } from '@/lib/cinematic/easing';

import { PICTURE, type Pile } from './pile';
import { placed } from './views';

/** Where a thing hangs behind the page, in the stage's units from the middle of the window; `z` is less than 0 there. */
export type Place = readonly [x: number, y: number, z: number];
/** How it is turned, in radians. */
export type Turn = readonly [pitch: number, yaw: number, roll: number];

/** How long a thing takes to sway once, in seconds, and how far, in radians. */
const SWAYS = [17, 0.16] as const;
/** What hangs sways by itself; `i` tells one thing from another, and `k` one axis from another. */
export const swayOf = ({ time }: Pile, i: number, k: number) =>
  SWAYS[1] * Math.sin((time / SWAYS[0]) * 2 * Math.PI * (1 + 0.23 * k) + i * 2.1 + k);

/** How near a thing is, 1 at the page and 0 as far as anything hangs: what is far is darker and softer. */
export const nearnessOf = (z: number) => clamp(1 + z / 1700);

const KEY = { width: 172, height: 92, corner: 17, tall: 34, bevel: 7 } as const;
interface HungKey {
  readonly shown: number;
  readonly size?: number;
  /** What is printed on it, if anything (host.ts). */
  readonly label?: number;
}
/** A loose key, like those on the board of modules. */
export function hangKey(pile: Pile, i: number, at: Place, turn: Turn, { shown, size = 1, label }: HungKey) {
  if (shown <= 0) return;
  Object.assign(
    pile,
    placed(pile.air, at, [
      turn[0] + 2.4 * swayOf(pile, i, 0),
      turn[1] + 2.4 * swayOf(pile, i, 1),
      turn[2] + 2.4 * swayOf(pile, i, 2)
    ])
  );
  pile.block({
    x: 0,
    y: 0,
    z: 0,
    width: KEY.width * size,
    height: KEY.height * size,
    corner: KEY.corner * size,
    tall: KEY.tall * size,
    bevel: KEY.bevel * size,
    tone: lerp(0.12, 0.42, nearnessOf(at[2])),
    alpha: shown,
    label,
    ink: 1,
    print: 0.8
  });
}

/** How much of its colours a picture has, the farthest and the nearest. */
const COLOURS = [0.6, 0.95] as const;
/** Pictures are drawn no lighter than one that is this light on the whole. */
const DARK = 0.3;
interface HungPicture {
  readonly shown: number;
  readonly width: number;
  readonly height: number;
  /** Which of the pictures that were asked for, and how far it is lit up, 0 to 1. */
  readonly picture: number;
  readonly lit?: number;
}
/** A picture on a sheet of paper that bends a little in the air. */
export function hangPicture(
  pile: Pile,
  i: number,
  [x, y, z]: Place,
  turn: Turn,
  { shown, width, height, picture, lit = 0 }: HungPicture
) {
  if (shown <= 0) return;
  const near = nearnessOf(z);
  pile.view = pile.air;
  pile.sheet({
    x,
    y,
    z,
    width,
    height,
    corner: 22,
    pitch: turn[0] + swayOf(pile, i, 0),
    yaw: turn[1] + swayOf(pile, i, 1),
    roll: turn[2] + 0.4 * swayOf(pile, i, 2),
    curl: 30 * swayOf(pile, i, 3),
    kind: PICTURE,
    // A white page would shine out of the dark: it is held down to what a dark one gives.
    tone: (lerp(0.16, 0.5, near) + 0.2 * lit) * Math.min(1, DARK / (pile.lights[picture] || DARK)),
    alpha: shown * pile.arrived(picture),
    soft: lerp(14, 5, near),
    a: picture,
    b: lerp(lerp(...COLOURS, near), 1, lit),
    c: pile.stir.value
  });
}
