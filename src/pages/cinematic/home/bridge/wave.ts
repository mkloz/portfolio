import { lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { thrown } from './word-run';

/**
 * The drop lands on something dark and still, and a wave goes out from there over all of it. What lies there, the words
 * and the pictures, is met by the wave from the middle outward: it comes up, bobs, and lies still again. A droplet is
 * thrown up behind it and comes down as the full stop of the sentence. Everything follows from how far the splash has
 * come, 0 to 1, so it runs both ways with the scroll. Lengths are in stage units.
 */

export const LANDING: Point = { x: 720, y: 450 };
/** From the crest of the wave to where it has passed, and the farthest corner that it has to get to. */
const LENGTH = 230;
const FARTHEST = 1060;
const REACH = FARTHEST + 2.3 * LENGTH;
/** The front of the light it brings is this soft. */
const SOFT = 150;
/** A thing begins to be there this far behind the front, once the drop has gone under, and is all there this far. It is
 * calm again a few lengths behind. */
const MEETS = [55, 190] as const;
const CALMS = 1.35;

/** The rings: how far each is behind the front, and how bright it sets out. */
export const RINGS = [
  { behind: 0, light: 0.62 },
  { behind: 120, light: 0.34 },
  { behind: 270, light: 0.2 }
] as const;

export type Wave = ReturnType<typeof waveAt>;
/** The wave when it has come so far, 0 to 1. The drop's own sets out from where that lands. */
export function waveAt(splash: number, from: Point = LANDING) {
  const front = REACH * splash * (1.45 - 0.45 * splash);
  /** Whatever is left of the bobbing is gone by the end. */
  const lively = 1 - splash ** 4;
  const passed = (at: Point) => front - Math.hypot(at.x - from.x, at.y - from.y);
  return {
    /** How much of a thing there is once the wave has got to it, 0 to 1. */
    met: (at: Point) => smoothstep(segmentProgress(passed(at), ...MEETS)),
    /** How far up the wave has it, 1 at its crest; below 0 it is in the trough behind. */
    bob(at: Point) {
      const q = passed(at) / LENGTH;
      return q <= 0 ? 0 : lively * 1.6 * Math.exp(-CALMS * q) * Math.sin(1.3 * Math.PI * q);
    },
    /** How far it has gone past, in its own lengths. */
    past: (at: Point) => passed(at) / LENGTH,
    /** The part of the surface it has uncovered, round a point given in the masked element's own units, until that is
     * all of it as far as `farthest`. */
    mask: ({ x, y }: Point, farthest: number) =>
      splash < 1 && front - SOFT < farthest
        ? `radial-gradient(circle at ${x}px ${y}px,#000 ${Math.max(0, front - SOFT).toFixed(0)}px,transparent ${front.toFixed(0)}px)`
        : 'none',
    /** How far across a ring is, and how bright. */
    ring({ behind, light }: (typeof RINGS)[number]) {
      const across = 2 * (front - behind);
      const faded = Math.max(0, 1 - front / FARTHEST);
      return { across, light: across > 0 ? light * faded ** 1.4 * segmentProgress(across, 0, 120) : 0 };
    }
  };
}

/** When the droplet flies, as shares of the splash, how high it goes over where it left, and how large it is there. */
const FLIES = [0.07, 0.5] as const;
const HOPS = [0.5, 0.62] as const;
const OVER = 170;
const HOP = 16;
const DROPLET = 18;
const DRAWN = 0.3;

/** From here on the droplet is the full stop. */
export const DROPLET_LANDS = HOPS[1];

/** The droplet on its way to the end of the sentence; null before it is thrown up, and once it lies there. */
export function dropletAt(splash: number, home: Point & { readonly size: number }) {
  if (splash <= FLIES[0] || splash >= HOPS[1]) return null;
  const flown = segmentProgress(splash, ...FLIES);
  const hop = segmentProgress(splash, ...HOPS);
  const y = hop
    ? home.y - 4 * HOP * hop * (1 - hop)
    : thrown(flown, LANDING.y, home.y, Math.min(LANDING.y, home.y) - OVER);
  // Quickest where it leaves and where it lands.
  const quick = hop ? 0 : Math.abs(2 * flown - 1) ** 2;
  const long = Math.exp(DRAWN * quick);
  const size = lerp(DROPLET, home.size, smoothstep(flown)) * segmentProgress(splash, FLIES[0], FLIES[0] + 0.03);
  return { x: lerp(LANDING.x, home.x, flown), y, width: size / long, height: size * long };
}
