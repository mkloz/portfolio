/**
 * The project pictures that float round the name: which they are, and where each one is for a time, a scroll and a
 * throw. Nothing here remembers anything, so the scroll plays both ways and a card thrown away always finds its place.
 *
 * Places are in stage units (1440 by 900, wider on a wide window). A card hangs in space before an eye that looks
 * at the middle of the stage: depth 0 is close to the glass, 1 is far behind it.
 */

import { clamp, easeOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { NAME_BOX } from './name-box';

/** How far the eye is from the stage, and the point it looks at. */
export const EYE = 1200;
export const CENTRE: Point = { x: 720, y: 450 };

export interface Card {
  readonly project: string;
  /** Its picture in public/project-media, without the size and the ending; and the picture's height for a width of 1. */
  readonly picture: string;
  readonly ratio: number;
  /** Where its middle rests on the stage, and how wide it looks there. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly depth: number;
  /** Placed by the name's letters, before or behind them, rather than by the room under it. */
  readonly byName?: boolean;
  readonly before?: boolean;
  /** How it is turned: about its level axis, its upright one, and in its own plane, in radians. */
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
  /** The direction it is soft along at rest. */
  readonly smear: number;
}

// Nearer cards are larger and sharper. All leave the words, the photo and the chapter marks clear.
export const CARDS: readonly Card[] = [
  {
    project: 'citywheels',
    picture: 'citywheels/demo-tablet-thumb',
    ratio: 309 / 480,
    x: 196,
    y: 500,
    width: 272,
    depth: 0.1,
    pitch: 0.16,
    yaw: 0.34,
    roll: -0.2,
    smear: 0.5
  },
  {
    project: 'chronos',
    picture: 'chronos/chronos-dark',
    ratio: 283 / 480,
    x: 1176,
    y: 490,
    width: 276,
    depth: 0.16,
    pitch: -0.2,
    yaw: -0.36,
    roll: 0.24,
    smear: 2.5
  },
  {
    project: 'uevent',
    picture: 'uevent/map',
    ratio: 226 / 480,
    byName: true,
    before: true,
    x: 612,
    y: 292,
    width: 232,
    depth: 0,
    pitch: 0.24,
    yaw: -0.2,
    roll: -0.14,
    smear: 1.4
  },
  {
    project: 'usof',
    picture: 'usof/usof-dark',
    ratio: 333 / 480,
    x: 884,
    y: 566,
    width: 168,
    depth: 0.66,
    pitch: 0.3,
    yaw: 0.44,
    roll: -0.42,
    smear: 1.15
  },
  {
    project: 'webster',
    picture: 'webster/webster-dark',
    ratio: 255 / 480,
    x: 72,
    y: 816,
    width: 250,
    depth: 0.3,
    pitch: -0.2,
    yaw: 0.3,
    roll: 0.34,
    smear: 2.2
  },
  {
    project: 'uevent',
    picture: 'uevent/demo-mobile-preview',
    ratio: 823 / 467,
    byName: true,
    x: 958,
    y: 104,
    width: 118,
    depth: 0.45,
    pitch: 0.2,
    yaw: -0.3,
    roll: 0.22,
    smear: 1.9
  },
  {
    project: 'findafew',
    picture: 'findafew/findafew-dark',
    ratio: 255 / 480,
    x: 1316,
    y: 792,
    width: 262,
    depth: 0.22,
    pitch: 0.26,
    yaw: -0.26,
    roll: -0.3,
    smear: 0.8
  },
  {
    project: 'webster',
    picture: 'webster/import-image',
    ratio: 228 / 480,
    x: 440,
    y: 654,
    width: 158,
    depth: 0.8,
    pitch: -0.3,
    yaw: 0.36,
    roll: 0.3,
    smear: 0.35
  },
  {
    project: 'findafew',
    picture: 'findafew/showcase-findafew',
    ratio: 270 / 480,
    x: 470,
    y: 436,
    width: 150,
    depth: 1,
    pitch: 0.34,
    yaw: -0.4,
    roll: -0.5,
    smear: 2.7
  }
];

/** A card in a window of a given width: where it rests, how wide it looks, and its place in the ring round the name. */
export interface Home {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** Its distance from the glass, towards the eye. */
  readonly z: number;
  readonly angle: number;
}
export interface Layout {
  readonly homes: readonly Home[];
  readonly ring: { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number };
}

/** The foot of the words under the name, before the name grows and pushes them down. */
const WORDS_FOOT = 320;
const NEAR_Z = 150;
const FAR_Z = -900;
/** The ring leans: its back passes behind the letters, its front under them. */
const RING = { lower: 95, ry: 182 };

export function layOut(cards: readonly Card[], bleed: number): Layout {
  const nameGrow = 1 + (2 * bleed) / NAME_BOX.width;
  const words = WORDS_FOOT + NAME_BOX.height * (nameGrow - 1);
  const middle = { x: CENTRE.x, y: NAME_BOX.top + (NAME_BOX.height / 2) * nameGrow };
  const placed = cards.map(({ x, y, width, depth, byName }) => ({
    x: CENTRE.x + (x - CENTRE.x) * (byName ? nameGrow : 1 + bleed / CENTRE.x),
    y: byName
      ? NAME_BOX.top + (y - NAME_BOX.top) * nameGrow
      : words + ((y - WORDS_FOOT) * (900 - words)) / (900 - WORDS_FOOT),
    width: width * (1 + bleed / 3000) * (byName ? 1 + (nameGrow - 1) / 2 : 1),
    z: lerp(NEAR_Z, FAR_Z, depth)
  }));
  // Each goes to the place in the ring that is on its own side of the name, so none crosses another on the way.
  const turn = (at: Point) => Math.atan2((at.y - middle.y) * 2.4, at.x - middle.x);
  const order = placed.map((_, i) => i).sort((a, b) => turn(placed[a]) - turn(placed[b]));
  const first = turn(placed[order[0]]);
  const homes = placed.map((place, i) => ({
    ...place,
    angle: first + (order.indexOf(i) / placed.length) * Math.PI * 2
  }));
  return {
    homes,
    ring: {
      x: middle.x,
      y: middle.y + RING.lower * nameGrow,
      rx: (NAME_BOX.width / 2 - 60) * nameGrow,
      ry: RING.ry * nameGrow
    }
  };
}

// The way back from a throw: how firmly a card is drawn home, per second. It loses its speed on the way and never
// swings past.
const HOMING = 1.7;
/** The fastest a card leaves the hand, in stage units a second, and the fastest it spins, in radians a second. */
const FASTEST = 3600;
const FASTEST_SPIN = 5;

/** A card let go: how far from home it was, how fast it was going, and the same for its turn. */
export interface Throw {
  readonly x: number;
  readonly y: number;
  readonly speedX: number;
  readonly speedY: number;
  readonly turn: number;
  readonly spin: number;
}

export function throwCard(from: Point, speed: Point, grip: Point, turn: number): Throw {
  const fast = Math.hypot(speed.x, speed.y);
  const kept = fast > FASTEST ? FASTEST / fast : 1;
  // Thrown by its edge it spins, thrown by its middle it does not.
  const spin = ((grip.x * speed.y - grip.y * speed.x) * kept) / (160 * 160);
  return {
    x: from.x,
    y: from.y,
    speedX: speed.x * kept,
    speedY: speed.y * kept,
    turn,
    spin: clamp(spin, -FASTEST_SPIN, FASTEST_SPIN)
  };
}

const homing = (from: number, speed: number, seconds: number) =>
  (from + (speed + HOMING * from) * seconds) * Math.exp(-HOMING * seconds);

/** How far from home a thrown card is, this many seconds after it was let go. */
export function thrownAt(thrown: Throw, seconds: number) {
  const time = Math.max(0, seconds);
  return {
    x: homing(thrown.x, thrown.speedX, time),
    y: homing(thrown.y, thrown.speedY, time),
    turn: homing(thrown.turn, thrown.spin, time)
  };
}

export const GATHER_SECONDS = 1.9;
/** The ring round the name: how far into it the cards are, and how far it has turned. */
export function gatherAt(seconds: number) {
  if (seconds <= 0 || seconds >= GATHER_SECONDS) return { amount: 0, turn: 0 };
  const near = smoothstep(segmentProgress(seconds, 0, 0.62));
  const back = smoothstep(segmentProgress(seconds, 1.02, GATHER_SECONDS));
  return { amount: near * (1 - back), turn: 0.62 * smoothstep(seconds / GATHER_SECONDS) - 0.31 };
}

/** The scroll carries the cards past the eye between these moments of the film; the near ones go first. */
const FLY_FROM = 0.02;
const FLY_LAST = 0.62;
const FLY_FIRST = 0.44;
export const ALL_GONE = FLY_LAST;

/** How far a card is on its way past the eye, 0 to 1. */
function flownAt(t: number, depth: number) {
  const p = segmentProgress(t, FLY_FROM, lerp(FLY_FIRST, FLY_LAST, depth));
  return p * p * (1.5 - 0.5 * p);
}

const INTRO_FROM = 980;
const INTRO_STEP = 105;
const INTRO_LENGTH = 1250;
export const introStart = (index: number) => INTRO_FROM + index * INTRO_STEP;
/** How far in from the depths a card has come, this long after its start. */
export const arrivedAt = (ms: number) => 1 - Math.pow(1 - clamp(ms / INTRO_LENGTH), 4);

export interface Moment {
  /** Seconds of drift. */
  readonly time: number;
  /** The film's time. */
  readonly t: number;
  /** The pointer as the whole field gives to it, -1 to 1 each way. */
  readonly pointer: Point;
  readonly gather: { readonly amount: number; readonly turn: number };
}
/** What the visitor has done to one card. */
export interface Touch {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  /** How far it has turned to the pointer, in radians. */
  readonly pitch: number;
  readonly yaw: number;
  /** 1 when it is held up to the visitor: flat and whole. */
  readonly flat: number;
  /** 1 when it is looked at: it comes together. */
  readonly focus: number;
}
export const UNTOUCHED: Touch = { x: 0, y: 0, turn: 0, pitch: 0, yaw: 0, flat: 0, focus: 0 };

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
}
type Vector = readonly [x: number, y: number, z: number];

/** How much larger a thing at this distance looks than on the glass. */
export const nearness = (z: number) => EYE / Math.max(EYE - z, 1);

const FAR_AWAY = -5200;
const RING_WIDTH = 160;
/** How far the field gives to the pointer, near and far. */
const GIVE = [30, 7] as const;

export function placeCard(
  card: Card,
  home: Home,
  ring: Layout['ring'],
  moment: Moment,
  touch: Touch,
  arrived = 1
): Place {
  const { depth } = card;
  const { time, gather, pointer } = moment;
  const flown = flownAt(moment.t, depth);
  // Every card has a slow sway of its own.
  const own = home.angle * 5.3 + depth * 9;
  const sway = (rate: number, shift: number) => Math.sin(time * rate + own * shift);
  const reach = lerp(11, 7, depth);
  const give = lerp(GIVE[0], GIVE[1], depth);
  let x = home.x + reach * sway(0.23, 1) - give * pointer.x + touch.x;
  let y = home.y + reach * sway(0.19, 1.7) - give * 0.7 * pointer.y + touch.y;
  let width = home.width;
  if (gather.amount > 0) {
    const angle = home.angle + gather.turn;
    x = lerp(x, ring.x + ring.rx * Math.cos(angle), gather.amount);
    y = lerp(y, ring.y + ring.ry * Math.sin(angle), gather.amount);
    const nearer = 1 + 0.22 * Math.sin(angle);
    width = lerp(width, RING_WIDTH * nearer * (home.width / card.width), gather.amount);
  }

  // In from the depths, and out past the eye: the farther from the middle, the faster it goes by.
  const z = lerp(lerp(FAR_AWAY, home.z, arrived), EYE * 0.93, flown);
  const closer = nearness(z) / nearness(home.z);
  x = CENTRE.x + (x - CENTRE.x) * closer * (1 + 0.5 * flown);
  y = CENTRE.y + (y - CENTRE.y) * closer * (1 + 0.5 * flown);
  width *= closer * (1 - 0.35 * flown);

  const loose = 1 - touch.flat;
  const calm = loose * (1 - 0.55 * touch.focus) * (1 - 0.5 * gather.amount);
  const pitch = (card.pitch + 0.05 * sway(0.17, 2.3)) * calm + touch.pitch * loose - 0.3 * flown;
  const yaw = (card.yaw + 0.06 * sway(0.21, 3.1)) * calm + touch.yaw * loose;
  const roll = (card.roll + 0.022 * sway(0.13, 1.3)) * loose * (1 - 0.5 * gather.amount) + touch.turn * loose;
  const { across, down } = turned(pitch, yaw, roll);

  // At rest a far card is a little out of focus and drawn out along a line of its own; flying in or out,
  // along the way it flies.
  const together = (1 - touch.focus) * (1 - touch.flat) * (1 - 0.7 * gather.amount);
  const rest = lerp(4, 33, Math.pow(depth, 1.25)) * together;
  const away = Math.hypot(x - CENTRE.x, y - CENTRE.y) || 1;
  const rush = 210 * flown + 90 * (1 - arrived);
  return {
    x,
    y,
    z,
    width,
    height: width * card.ratio,
    across,
    down,
    smear: {
      x: Math.cos(card.smear) * rest + ((x - CENTRE.x) / away) * rush,
      y: Math.sin(card.smear) * rest + ((y - CENTRE.y) / away) * rush
    },
    blur: lerp(0, 3.4, depth * depth) * together + 7 * flown + 3 * (1 - arrived),
    shown: smoothstep(clamp(arrived * 1.5))
  };
}

/** The directions across and down a card that is rolled in its own plane, then turned to one side and tipped. */
function turned(pitch: number, yaw: number, roll: number): { across: Vector; down: Vector } {
  const [sp, cp, sy, cy, sr, cr] = [pitch, yaw, roll].flatMap((angle) => [Math.sin(angle), Math.cos(angle)]);
  const level: Vector = [cy, 0, -sy];
  const upright: Vector = [-sy * sp, cp, -cy * sp];
  const mix = (a: number, b: number): Vector => [
    a * level[0] + b * upright[0],
    a * level[1] + b * upright[1],
    a * level[2] + b * upright[2]
  ];
  return { across: mix(cr, sr), down: mix(-sr, cr) };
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

/** How much a card this far from the pointer has to do with it, 0 to 1. */
export const answerTo = (distance: number, width: number) => {
  const away = distance / (width * 0.55 + 130);
  return easeOutCubic(clamp(1.35 - away));
};
