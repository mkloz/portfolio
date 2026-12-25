import { skillGroups } from '@/data/cinematic/home-skills';
import { clamp, easeOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { Point } from '@/lib/cinematic/types';

import { createString, type RibbonString } from './ribbon-string';

/**
 * Five flat ribbons, woven: all of them one height from end to end, and where two cross, one passes over and the other
 * under. Each is stretched like a string (ribbon-string.ts), and what is printed on it moves with it. Everything along
 * a ribbon is counted in steps of its path.
 */

/** A ribbon's height, everywhere along it. */
export const RIBBON_WIDTH = 54;
/** The length of one step at rest, in stage units. */
export const STEP = 6;
const PATH = [-460, 1900] as const;

/** Where a ribbon passes: how far across, how far down, and how high it lies in the weave. It runs level there. */
type Place = readonly [x: number, y: number, over: number];
interface Route {
  readonly group: number;
  readonly fromRight: boolean;
  readonly places: readonly Place[];
  readonly phase: number;
}
const ribbonRoutes: readonly Route[] = [
  {
    group: 1,
    fromRight: false,
    places: [
      [-460, 296, 4],
      [150, 288, 4],
      [800, 118, 3.4],
      [1900, 104, 1]
    ],
    phase: 0.4
  },
  {
    group: 2,
    fromRight: true,
    places: [
      [-460, 648, 1],
      [180, 636, 2],
      [1180, 282, 1],
      [1900, 262, 1]
    ],
    phase: 2.1
  },
  {
    group: 4,
    fromRight: false,
    places: [
      [-460, 470, 2],
      [130, 464, 3],
      [960, 796, 3],
      [1900, 812, 3]
    ],
    phase: 3.7
  },
  {
    group: 3,
    fromRight: true,
    places: [
      [-460, 822, 1],
      [380, 812, 1],
      [1220, 640, 2],
      [1900, 628, 2]
    ],
    phase: 5.2
  },
  {
    group: 0,
    fromRight: false,
    places: [
      [-460, 104, 2],
      [140, 112, 2],
      [1120, 456, 5],
      [1900, 466, 5]
    ],
    phase: 1.3
  }
];

export const CORE_RIBBON = ribbonRoutes.findIndex(({ group }) => group === 0);
export const ribbonForGroup = (group: number) => ribbonRoutes.findIndex((ribbon) => ribbon.group === group);

interface RibbonGlyph {
  /** Its middle, in steps. */
  readonly at: number;
  readonly char: string;
  readonly isTag: boolean;
  /** Half the room it takes, in steps. */
  readonly half: number;
}
/** A skill, or the group's name, as it stands on the ribbon now, in steps. */
export interface RibbonWord {
  readonly from: number;
  readonly to: number;
  readonly isTag: boolean;
}
export interface RibbonSurface {
  readonly start: number;
  readonly end: number;
  readonly dark: boolean;
  readonly textAlpha: number;
}
interface RibbonLetter {
  readonly char: string;
  readonly isTag: boolean;
  /** Part of a word, and not of the space between two. */
  readonly inWord: boolean;
}
export interface Ribbon {
  readonly group: number;
  readonly fromRight: boolean;
  readonly phase: number;
  readonly direction: number;
  readonly fallDelay: number;
  readonly fallDrift: number;
  /** Its path at rest, and how high it lies in the weave there. */
  readonly baseX: Float32Array;
  readonly baseY: Float32Array;
  readonly over: Float32Array;
  /** Its last step. */
  readonly length: number;
  /** Mean height in the weave, by which it is drawn. */
  readonly level: number;
  /** As it is now: its path, and half its height: the ribbon's own, until it opens into its list. */
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly half: Float32Array;
  readonly string: RibbonString;
  readonly text: readonly RibbonLetter[];
  readonly glyphs: RibbonGlyph[];
  readonly words: RibbonWord[];
  light: number;
  textOffset: number;
  period: number;
  surface: RibbonSurface | null;
}
export interface PathSample {
  x: number;
  y: number;
  angle: number;
}
export const pathSample = (): PathSample => ({ x: 0, y: 0, angle: 0 });

/** Where a route passes at x, and how high it lies there. */
function placeAt(places: readonly Place[], x: number): readonly [y: number, over: number] {
  const next = places.findIndex(([at]) => at >= x);
  if (next === 0) return [places[0][1], places[0][2]];
  if (next < 0) return [places[places.length - 1][1], places[places.length - 1][2]];
  const [x0, y0, over0] = places[next - 1];
  const [x1, y1, over1] = places[next];
  const f = smoothstep((x - x0) / (x1 - x0));
  return [lerp(y0, y1, f), lerp(over0, over1, f)];
}

/** Points at one step from each other along the route. */
function walk({ places, phase }: Route) {
  const at = (x: number) => placeAt(places, x)[0] + 9 * Math.sin((x / 760) * 2 * Math.PI + phase);
  const x: number[] = [];
  const y: number[] = [];
  let left = 0;
  let [px, py] = [PATH[0] as number, at(PATH[0])];
  x.push(px);
  y.push(py);
  for (let qx = PATH[0] + 1; qx <= PATH[1]; qx++) {
    const qy = at(qx);
    const way = Math.hypot(qx - px, qy - py);
    left += way;
    if (left >= STEP) {
      const back = (left - STEP) / way;
      x.push(lerp(qx, px, back));
      y.push(lerp(qy, py, back));
      left -= STEP;
    }
    [px, py] = [qx, qy];
  }
  return { baseX: Float32Array.from(x), baseY: Float32Array.from(y) };
}

export function createRibbons(): Ribbon[] {
  return ribbonRoutes.map((route, index) => {
    const { baseX, baseY } = walk(route);
    const count = baseX.length;
    const over = baseX.map((x) => placeAt(route.places, x)[1]);
    const [name, technologies] = skillGroups[route.group];
    const letters = (words: string, isTag: boolean, inWord: boolean) =>
      Array.from(words.toUpperCase(), (char): RibbonLetter => ({ char, isTag, inWord }));
    return {
      group: route.group,
      fromRight: route.fromRight,
      phase: index * 1.7,
      direction: index % 2 ? -1 : 1,
      fallDelay: 0.04 * index,
      fallDrift: ((index % 3) - 1) * 70,
      baseX,
      baseY,
      over,
      length: count - 1,
      level: over.reduce((sum, value) => sum + value, 0) / count,
      x: baseX.slice(),
      y: baseY.slice(),
      half: new Float32Array(count).fill(RIBBON_WIDTH / 2),
      string: createString(count, STEP),
      text: [
        ...letters(name, true, true),
        ...letters('      ', false, false),
        ...technologies.flatMap((technology, i) => [
          ...(i ? letters('   ·   ', false, false) : []),
          ...letters(technology, false, true)
        ]),
        ...letters('      ', false, false)
      ],
      glyphs: [],
      words: [],
      light: route.group === 0 ? 1 : 0,
      textOffset: 0,
      period: 1,
      surface: null
    };
  });
}

/** The ribbon at a place along it. */
export function samplePath({ x, y, length }: Ribbon, at: number, out: PathSample) {
  const place = clamp(at, 0, length);
  const i = Math.min(Math.floor(place), length - 1);
  const f = place - i;
  const dx = x[i + 1] - x[i];
  const dy = y[i + 1] - y[i];
  out.x = x[i] + dx * f;
  out.y = y[i] + dy * f;
  out.angle = Math.atan2(dy, dx);
  return out;
}

/** The step at x, not looking further back than `from`. */
function stepAtX(ribbon: Ribbon, x: number, from = 0) {
  const last = ribbon.length;
  let i = from;
  while (i < last - 1 && ribbon.x[i + 1] < x) i++;
  return i + clamp((x - ribbon.x[i]) / (ribbon.x[i + 1] - ribbon.x[i] || 1));
}
const alongAt = (values: Float32Array, at: number) => {
  const i = Math.min(Math.floor(at), values.length - 2);
  return lerp(values[i], values[i + 1], at - i);
};
export const ribbonYAtX = (ribbon: Ribbon, x: number) => alongAt(ribbon.y, stepAtX(ribbon, x));
/** Where x is along it, and how far down it would be there if nothing pulled at its string. */
export function restAt(ribbon: Ribbon, x: number) {
  const at = stepAtX(ribbon, x);
  return { at, y: alongAt(ribbon.y, at) - alongAt(ribbon.string.off, at) };
}

export interface Crossing {
  /** Where it is on each of the two, in steps, and which is in front. */
  readonly a: number;
  readonly b: number;
  readonly aInFront: boolean;
}
const CROSSING_STEP = 8;
/** Where two ribbons cross, and which of them lies over the other there. */
export function crossings(a: Ribbon, b: Ribbon): Crossing[] {
  const found: Crossing[] = [];
  let [stepA, stepB, before] = [0, 0, 0];
  for (let x = PATH[0]; x <= PATH[1]; x += CROSSING_STEP) {
    const atA = stepAtX(a, x, Math.floor(stepA));
    const atB = stepAtX(b, x, Math.floor(stepB));
    const apart = alongAt(a.y, atA) - alongAt(b.y, atB);
    if (x > PATH[0] && apart > 0 !== before > 0) {
      const back = apart / (apart - before);
      const [onA, onB] = [lerp(atA, stepA, back), lerp(atB, stepB, back)];
      found.push({ a: onA, b: onB, aInFront: alongAt(a.over, onA) > alongAt(b.over, onB) });
    }
    [stepA, stepB, before] = [atA, atB, apart];
  }
  return found;
}

export function ribbonEntrance(t: number, index: number) {
  // The prototype's eo: an ease-out cubic.
  return easeOutCubic(segmentProgress(t, K.thIn[0] + index * 0.13, K.thIn[0] + 1 + index * 0.13));
}

export function poseRibbon(ribbon: Ribbon, t: number, now: number, reducedMotion: boolean) {
  const fall = segmentProgress(t, K.fall[0] + ribbon.fallDelay, K.fall[1] + ribbon.fallDelay) ** 2;
  const { off } = ribbon.string;
  ribbon.half.fill(RIBBON_WIDTH / 2);
  for (let i = 0; i < ribbon.x.length; i++) {
    let x = ribbon.baseX[i];
    let y = ribbon.baseY[i];
    if (!reducedMotion) {
      y += Math.sin(i * 0.03 + now * 0.0009 + ribbon.phase) * 4 + off[i];
      x += Math.cos(i * 0.025 + now * 0.0007 + ribbon.phase) * 2;
    }
    if (fall > 0) {
      y += fall * (980 + 200 * Math.sin(i * 0.02 + ribbon.phase));
      x += fall * ribbon.fallDrift;
    }
    ribbon.x[i] = x;
    ribbon.y[i] = y;
  }
}

/** Room round a ribbon that still belongs to it, for the pointer. */
const HIT_ROOM = 12;

/** The ribbon at a point, and the step it is nearest to: the one on top where several lie there. */
export function hitRibbon(
  ribbons: readonly Ribbon[],
  t: number,
  { x, y }: Point,
  skip: (index: number) => boolean
): { readonly index: number; readonly at: number } | null {
  let best: { index: number; at: number } | null = null;
  let score = -Infinity;
  ribbons.forEach((ribbon, index) => {
    if (skip(index)) return;
    const reach = ribbonEntrance(t, index) * ribbon.length;
    const [start, end] = ribbon.fromRight ? [ribbon.length - reach, ribbon.length] : [0, reach];
    let nearest = -1;
    let closest = 1e12;
    for (let i = Math.ceil(start); i <= end; i++) {
      const distance = (ribbon.x[i] - x) ** 2 + (ribbon.y[i] - y) ** 2;
      if (distance < closest) {
        closest = distance;
        nearest = i;
      }
    }
    if (nearest < 0) return;
    const out = Math.sqrt(closest) - ribbon.half[nearest];
    if (out > HIT_ROOM) return;
    // On it, the upper one wins; beside it, the one that is less far off, and only where nothing lies.
    const next = out <= 0 ? 100 + ribbon.over[nearest] : -out;
    if (next <= score) return;
    score = next;
    const other = Math.min(ribbon.length, nearest + 1);
    const [dx, dy] = [ribbon.x[other] - ribbon.x[nearest], ribbon.y[other] - ribbon.y[nearest]];
    const along = ((x - ribbon.x[nearest]) * dx + (y - ribbon.y[nearest]) * dy) / (dx * dx + dy * dy || 1);
    best = { index, at: nearest + clamp(along, -0.5, 0.5) };
  });
  return best;
}

/** The word at a step, or the nearest one to it. */
export function wordAt(words: readonly RibbonWord[], at: number): RibbonWord | null {
  let best: RibbonWord | null = null;
  let closest = Infinity;
  for (const word of words) {
    const away = Math.max(word.from - at, at - word.to, 0);
    if (away < closest) {
      closest = away;
      best = word;
    }
  }
  return best;
}
