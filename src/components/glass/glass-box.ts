import { clamp } from '@/lib/cinematic/easing';

import type { GlassLook } from './glass';
import { type Outline, roundPoints } from './outline';
import { cornersAt, flatten, type Quad } from './quad';

// What the pointer's glass can lie on, as the pointer (components/motion/cursor.ts) and the film's scenes give it, and
// how it bends there.

/** How the glass bends what is under it: the drop as a lens, a word only in the room round it, a picture at its rim. */
export const lens = (drop: number): GlassLook => ({ depth: drop * 0.44, bend: drop * 0.17, swell: 0.1, soft: 0.4 });
export const LOOSE_LENS: GlassLook = { depth: 38, bend: 17, swell: 0.05 };
const SLAB: GlassLook = { depth: 42, bend: 18, soft: 0.35 };
/** A sheet that is narrower than this bends less deep. */
const SLAB_FULL = 150;
export const slab = (least: number): GlassLook => {
  const share = Math.min(1, Math.round((least / SLAB_FULL) * 10) / 10);
  return share === 1 ? SLAB : { ...SLAB, depth: SLAB.depth * share, bend: SLAB.bend * share };
};
export const CLEAR_DEPTH = 9;
export const clear = (room: number): GlassLook => {
  const depth = clamp(room, 3, CLEAR_DEPTH);
  return { depth, bend: depth * 0.5 };
};

/** What the glass is on. */
export interface GlassBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  /** A word has the glass round it, and a panel of text too; a picture is under it, up to its edges. */
  readonly kind: 'word' | 'panel' | 'picture';
  /** Between a word and the rim of its glass, where it bends. */
  readonly room?: number;
  readonly angle?: number;
  readonly corners?: Quad;
  /** The line round the thing itself, where that is no rectangle. */
  readonly outline?: Outline;
}

/** Its middle, size and corners in the window's pixels, and how far it is turned, in radians. Drawn out along its way it
 * is an ellipse, and its radius is -1. */
export interface GlassShape {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly angle: number;
  /** Lying on something turned in space, it has that thing's corners, and the rest is the rectangle nearest to them. */
  readonly corners?: Quad;
  /** Round something of any shape, the points of its outline in the window (glass/outline.ts). */
  readonly points?: Float32Array;
}

/** The glass on a sheet turned in space, from its corners as they are seen and its own round ones. One with something
 * printed on it is a panel, and bends only as far in as its margin goes. */
export const sheetShape = (corners: Quad, radius: number, margin?: number): GlassBox => ({
  ...flatten(corners),
  corners,
  radius,
  kind: margin === undefined ? 'picture' : 'panel',
  room: margin
});

/** The rectangle that an outline is drawn out of has corners this round, as a share of its shorter side. */
const OUT_OF = 0.3;
/** The glass round an outline, traced from what is drawn at this point of the window. */
export const outlineShape = (
  outline: Outline,
  x: number,
  y: number,
  kind: GlassBox['kind'],
  room?: number
): GlassBox => ({
  x: x + outline.left + outline.width / 2,
  y: y + outline.top + outline.height / 2,
  width: outline.width,
  height: outline.height,
  radius: Math.min(outline.width, outline.height) * OUT_OF,
  kind,
  room,
  outline
});
/** How far each point of an outline is from the rectangle it is drawn out of. */
const bulges = new WeakMap<Outline, Float32Array>();
export const bulgeOf = (outline: Outline, radius: number) => {
  let bulge = bulges.get(outline);
  if (!bulge) {
    const flat = roundPoints(outline.width, outline.height, radius);
    bulges.set(outline, (bulge = outline.points.map((value, i) => value - flat[i])));
  }
  return bulge;
};

/** How far the corners are from those of the rectangle nearest to them: across and down, one after another. */
export const skewOf = ({ corners, x, y, width, height, angle = 0 }: GlassBox | GlassShape) => {
  if (!corners) return new Array<number>(8).fill(0);
  const flat = cornersAt({ x, y, width, height, angle });
  return corners.flatMap((corner, i) => [corner.x - flat[i].x, corner.y - flat[i].y]);
};
