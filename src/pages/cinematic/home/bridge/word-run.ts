import { lerp, segmentProgress } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

// The full stop of "Skills.", pressed: it leaps back over the word to its first letter, runs along the tops of all six,
// each of which gives under it, and drops into its place again. Lengths are in stage units, times in seconds.

export interface WordPlaces {
  /** The middle of each letter, and of the full stop after them. */
  readonly letters: readonly number[];
  readonly stop: number;
  readonly floor: number;
  readonly capital: number;
}

/** Thrown up from one height and down to another over one apex, under one gravity: the height at `s`, 0 to 1. */
export function thrown(s: number, from: number, to: number, apex: number) {
  const up = Math.sqrt(Math.max(from - apex, 0));
  const down = Math.sqrt(Math.max(to - apex, 0));
  const top = up / (up + down || 1);
  return s < top ? apex + (from - apex) * (1 - s / top) ** 2 : apex + (to - apex) * ((s - top) / (1 - top || 1)) ** 2;
}

/** How long the leap back takes, a hop from letter to letter, and the drop to its place, and how far over the letters
 * each goes, as shares of a capital's height. */
const LEAP = { seconds: 0.66, over: 0.5 } as const;
const HOP = { seconds: 0.19, over: 0.2 } as const;
const DROP = { seconds: 0.34, over: 0.14 } as const;
/** Down again it bounces twice: how long, and how high. */
const BOUNCES = [
  [0.2, 0.13],
  [0.12, 0.035]
] as const;

const landsOn = (letter: number) => LEAP.seconds + letter * HOP.seconds;
export const runLasts = (letters: number) =>
  landsOn(letters - 1) + DROP.seconds + BOUNCES.reduce((sum, [seconds]) => sum + seconds, 0);

/** Where its foot is, so many seconds into the run. */
export function runAt(seconds: number, { letters, stop, floor, capital }: WordPlaces): Point {
  const top = floor - capital;
  const last = letters.length - 1;
  if (seconds < LEAP.seconds) {
    const s = seconds / LEAP.seconds;
    return { x: lerp(stop, letters[0], s), y: thrown(s, floor, top, top - LEAP.over * capital) };
  }
  if (seconds < landsOn(last)) {
    const hop = (seconds - LEAP.seconds) / HOP.seconds;
    const from = Math.floor(hop);
    const s = hop - from;
    return { x: lerp(letters[from], letters[from + 1], s), y: thrown(s, top, top, top - HOP.over * capital) };
  }
  let start = landsOn(last);
  if (seconds < start + DROP.seconds) {
    const s = (seconds - start) / DROP.seconds;
    return { x: lerp(letters[last], stop, s), y: thrown(s, top, floor, top - DROP.over * capital) };
  }
  start += DROP.seconds;
  for (const [lasts, height] of BOUNCES) {
    if (seconds < start + lasts) {
      const s = segmentProgress(seconds, start, start + lasts);
      return { x: stop, y: floor - 4 * height * capital * s * (1 - s) };
    }
    start += lasts;
  }
  return { x: stop, y: floor };
}

/** The letters it comes down on between two moments of the run. */
export const landedOn = (from: number, to: number, letters: number) =>
  Array.from({ length: letters }, (_, letter) => letter).filter(
    (letter) => landsOn(letter) > from && landsOn(letter) <= to
  );
