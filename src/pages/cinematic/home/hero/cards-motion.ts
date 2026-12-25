/**
 * The project pictures that float round the name: which they are, and where each one is for a time, a scroll and a
 * throw. Nothing here remembers anything, so the scroll plays both ways and a card thrown away always finds its place.
 *
 * Places are in stage units (1440 by 900, wider on a wide window). A card hangs in space before an eye that looks
 * at the middle of the stage: depth 0 is close to the glass, 1 is far behind it.
 */

import { clamp, easeInOutCubic, easeOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { CENTRE, nearness, type Place, turned } from '../pictures/place';
import { NAME_BOX } from './name-box';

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
  /** Placed by the name's letters, and before them, rather than by the room under it. */
  readonly byName?: boolean;
  /** How it is turned: about its level axis, its upright one, and in its own plane, in radians. */
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
  /** The direction it is soft along at rest. */
  readonly smear: number;
  /** Its place in the loader's row, from the middle one, and the part of it that the narrow card there shows, across from
   * 0 to 1. */
  readonly slot: number;
  readonly focus: number;
}

// One of each project, in a ring round the middle, which stays empty: three on the left and three on the right, the
// near ones at the sides and the far ones inside. Each is turned a little to the middle. All leave the words, the photo
// and the chapter marks clear.
export const CARDS: readonly Card[] = [
  {
    project: 'citywheels',
    picture: 'citywheels/demo-tablet-thumb',
    ratio: 309 / 480,
    x: 196,
    y: 560,
    width: 288,
    depth: 0.06,
    pitch: 0.1,
    yaw: 0.36,
    roll: -0.13,
    smear: 0.5,
    slot: -3,
    focus: 0.62
  },
  {
    project: 'chronos',
    picture: 'chronos/chronos-dark',
    ratio: 283 / 480,
    x: 1186,
    y: 552,
    width: 286,
    depth: 0.1,
    pitch: 0.1,
    yaw: -0.36,
    roll: 0.13,
    smear: 2.5,
    slot: 3,
    focus: 0.75
  },
  {
    project: 'uevent',
    picture: 'uevent/uevent-dark',
    ratio: 283 / 480,
    byName: true,
    x: 612,
    y: 296,
    width: 232,
    depth: 0,
    pitch: 0.2,
    yaw: 0.16,
    roll: -0.12,
    smear: 1.4,
    slot: -1,
    focus: 0.5
  },
  {
    project: 'usof',
    picture: 'usof/usof-dark',
    ratio: 333 / 480,
    x: 868,
    y: 488,
    width: 172,
    depth: 0.46,
    pitch: 0.16,
    yaw: -0.3,
    roll: 0.14,
    smear: 1.15,
    slot: 1,
    focus: 0.4
  },
  {
    project: 'webster',
    picture: 'webster/webster-dark',
    ratio: 255 / 480,
    x: 452,
    y: 762,
    width: 232,
    depth: 0.3,
    pitch: -0.2,
    yaw: 0.26,
    roll: 0.1,
    smear: 2.2,
    slot: -2,
    focus: 0.55
  },
  {
    project: 'findafew',
    picture: 'findafew/findafew-dark',
    ratio: 255 / 480,
    x: 990,
    y: 768,
    width: 244,
    depth: 0.2,
    pitch: -0.2,
    yaw: -0.24,
    roll: -0.09,
    smear: 0.8,
    slot: 2,
    focus: 0.5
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

/** From the loader's row each opens into its place in this time, the outer ones a little after the inner. */
export const OPENS_MS = 1250;
export const OPENS_EACH_MS = 45;
export const openedAt = (ms: number, slot: number) =>
  easeInOutCubic(clamp((ms - (Math.abs(slot) - 1) * OPENS_EACH_MS) / OPENS_MS));

// Without the loader's row to come from they come out of the depths.
const INTRO_FROM = 980;
const INTRO_STEP = 105;
const INTRO_LENGTH = 1250;
export const introStart = (index: number) => INTRO_FROM + index * INTRO_STEP;
/** How far in from the depths a card has come, this long after its start. */
export const arrivedAt = (ms: number) => 1 - Math.pow(1 - clamp(ms / INTRO_LENGTH), 4);

export interface Moment {
  /** Seconds of drift. */
  readonly time: number;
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

  // In from the depths.
  const z = lerp(FAR_AWAY, home.z, arrived);
  const closer = nearness(z) / nearness(home.z);
  x = CENTRE.x + (x - CENTRE.x) * closer;
  y = CENTRE.y + (y - CENTRE.y) * closer;
  width *= closer;

  const loose = 1 - touch.flat;
  const calm = loose * (1 - 0.55 * touch.focus) * (1 - 0.5 * gather.amount);
  const pitch = (card.pitch + 0.05 * sway(0.17, 2.3)) * calm + touch.pitch * loose;
  const yaw = (card.yaw + 0.06 * sway(0.21, 3.1)) * calm + touch.yaw * loose;
  const roll = (card.roll + 0.022 * sway(0.13, 1.3)) * loose * (1 - 0.5 * gather.amount) + touch.turn * loose;

  // At rest a far card is a little out of focus and drawn out along a line of its own; flying in, along
  // the way it flies.
  const together = (1 - touch.focus) * (1 - touch.flat) * (1 - 0.7 * gather.amount);
  const rest = lerp(3, 23, Math.pow(depth, 1.25)) * together;
  const away = Math.hypot(x - CENTRE.x, y - CENTRE.y) || 1;
  const rush = 60 * (1 - arrived);
  return {
    x,
    y,
    z,
    width,
    height: width * card.ratio,
    ...turned({ pitch, yaw, roll }),
    smear: {
      x: Math.cos(card.smear) * rest + ((x - CENTRE.x) / away) * rush,
      y: Math.sin(card.smear) * rest + ((y - CENTRE.y) / away) * rush
    },
    blur: lerp(0, 3.4, depth * depth) * together + 3 * (1 - arrived),
    shown: smoothstep(clamp(arrived * 1.5))
  };
}

/** How much a card this far from the pointer has to do with it, 0 to 1. */
export const answerTo = (distance: number, width: number) => {
  const away = distance / (width * 0.55 + 130);
  return easeOutCubic(clamp(1.35 - away));
};
