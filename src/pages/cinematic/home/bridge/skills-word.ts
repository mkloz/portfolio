import { clamp, easeSegment, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { Point } from '@/lib/cinematic/types';

import { opacity, style } from '../frame-dom';

// "SKILLS", in the middle of the screen. The paragraph's full stop jumps off the end of its sentence and comes down
// where the word begins; there a letter shoots up under it and throws it to the next one's place, and so on to the end,
// where it stays as the word's own full stop. Then the word goes dark and stands behind the ribbons until they fall.
// Lengths are in stage units; everything follows from the scene's time, so it runs both ways with the scroll.

export const WORD = 'Skills';
/** Anton's capitals, and where they stand in a line one em high, in ems. */
const CAPITAL = 0.861;
const BASELINE = 0.9235;
/** How high the word's capitals are. */
const HEIGHT = 320;
/** The full stop's width at the end of the word, and the room before it, as shares of a capital's height. */
const STOP = 0.17;
const STOP_ROOM = 0.05;

/** The share of the whole that the jump off the sentence takes; the letters share the rest evenly. */
const JUMP = 0.2;
/** It goes up this far over the sentence first, and this far over each letter that throws it. */
const OVER_SENTENCE = 150;
const THROWN = 0.2;
/** The part of a letter's turn in which it comes up, with the full stop on it, and how quick it still is at the end of
 * that, of its mean speed. */
const RISE = 0.3;
const LEAVES_AT = 0.64;
/** What is left of that speed stretches the letter, which swings back within its turn or two. */
const STRETCH = [0.26, 6, 7.4] as const;
/** At rest after the last letter: two more bounces, how long and how high. */
const BOUNCES = [
  [0.05, 0.13],
  [0.03, 0.035]
] as const;
/** Down for this long around a landing, in scene time, it is flat. */
const FLAT = 0.006;
const DRAWN = 0.2;

/** How bright it stays behind the ribbons, and how far it shifts with the pointer there. */
const BEHIND = 0.11;
const GIVES = 16;

/** Thrown up from one height and down to another over one apex, under one gravity: the height at `s`, 0 to 1. */
function thrown(s: number, from: number, to: number, apex: number) {
  const up = Math.sqrt(Math.max(from - apex, 0));
  const down = Math.sqrt(Math.max(to - apex, 0));
  const top = up / (up + down || 1);
  return s < top ? apex + (from - apex) * (1 - s / top) ** 2 : apex + (to - apex) * ((s - top) / (1 - top || 1)) ** 2;
}

export interface WordPlaces {
  /** The middle of each letter, and of the full stop after them. */
  readonly letters: readonly number[];
  readonly stop: number;
  readonly floor: number;
  readonly capital: number;
}

const turnLength = (letters: number) => ((K.bridgeWord[1] - K.bridgeWord[0]) * (1 - JUMP)) / letters;
/** When the full stop comes down where letter `i` will be; after the last letter, on its own place. */
export const landing = (i: number, letters: number) => K.bridgeWord[1] - (letters - i) * turnLength(letters);

/** How far up a letter is, 0 to 1, and how far it is stretched. */
export function letterAt(t: number, i: number, letters: number) {
  const turn = (t - landing(i, letters)) / turnLength(letters);
  if (turn <= 0) return { up: 0, stretch: 1 };
  const s = clamp(turn / RISE);
  const after = Math.max(0, turn - RISE);
  const [most, calms, swings] = STRETCH;
  return {
    up: (2 - LEAVES_AT) * s + (LEAVES_AT - 1) * s * s,
    stretch: 1 + most * Math.exp(-calms * after) * Math.sin(swings * after)
  };
}

/** Where the full stop's foot is. `home` is its foot in the sentence. */
export function stopAt(t: number, home: Point, { letters, stop, floor, capital }: WordPlaces): Point {
  const count = letters.length;
  const first = landing(0, count);
  if (t <= first) {
    const s = segmentProgress(t, K.bridgeWord[0], first);
    return { x: lerp(home.x, letters[0], s), y: thrown(s, home.y, floor, home.y - OVER_SENTENCE) };
  }
  if (t < K.bridgeWord[1]) {
    const turn = turnLength(count);
    const i = Math.min(count - 1, Math.floor((t - first) / turn));
    const s = (t - landing(i, count)) / turn;
    if (s <= RISE) return { x: letters[i], y: floor - capital * letterAt(t, i, count).up };
    const flight = (s - RISE) / (1 - RISE);
    const top = floor - capital;
    return {
      x: lerp(letters[i], letters[i + 1] ?? stop, flight),
      y: thrown(flight, top, floor, top - THROWN * capital)
    };
  }
  let start: number = K.bridgeWord[1];
  for (const [length, height] of BOUNCES) {
    if (t < start + length) {
      const s = (t - start) / length;
      return { x: stop, y: floor - 4 * height * capital * s * (1 - s) };
    }
    start += length;
  }
  return { x: stop, y: floor };
}

export function createSkillsWord(root: HTMLElement) {
  const letters = Array.from(root.querySelectorAll<HTMLElement>('span'));
  let places: WordPlaces = { letters: letters.map(() => 720), stop: 720, floor: 620, capital: HEIGHT };

  return {
    /** Lays the word out, with its full stop, in the middle. */
    measure() {
      const size = HEIGHT / CAPITAL;
      root.style.fontSize = `${size.toFixed(1)}px`;
      const width = root.offsetWidth + (STOP_ROOM + STOP) * HEIGHT;
      const left = 720 - width / 2;
      const floor = 450 + HEIGHT / 2;
      root.style.left = `${left.toFixed(1)}px`;
      root.style.top = `${(floor - size * BASELINE).toFixed(1)}px`;
      places = {
        letters: letters.map((letter) => left + letter.offsetLeft + letter.offsetWidth / 2),
        stop: left + width - (STOP * HEIGHT) / 2,
        floor,
        capital: HEIGHT
      };
    },

    /** Paints the letters and says where the full stop is, how large and how bright. */
    paint(t: number, home: Point & { readonly size: number }, pointerX: number) {
      const { capital, floor } = places;
      const count = letters.length;
      const back = easeSegment(t, K.wordBack);
      const light = lerp(1, BEHIND, back);
      const shift = -pointerX * GIVES * back;
      const leaves = (i: number) => segmentProgress(t, K.fall[0] + i * 0.02, K.fall[0] + 0.24 + i * 0.02) ** 2;
      const here = t > landing(0, count);
      opacity(root, here && leaves(count - 1) < 1 ? light : 0);
      if (here) {
        style(root, 'transform', shift ? `translateX(${shift.toFixed(1)}px)` : 'none');
        letters.forEach((letter, i) => {
          const { up, stretch } = letterAt(t, i, count);
          // A little past its own height, so that no round foot shows over the floor before its time.
          const down = (1 - up + leaves(i)) * 1.04 * capital;
          style(
            letter,
            'transform',
            down || stretch !== 1 ? `translateY(${down.toFixed(1)}px) scaleY(${stretch.toFixed(4)})` : 'none'
          );
        });
      }

      const gone = leaves(count);
      const at = stopAt(t, home, places);
      const near = 0.0015;
      const next = stopAt(t + near, home, places);
      const size = lerp(home.size, STOP * capital, smoothstep(segmentProgress(t, K.bridgeWord[0], landing(0, count))));
      // Flat as it lands, and drawn out along its way between.
      let flat = 0;
      for (let i = 0; i <= count; i++) flat = Math.max(flat, 1 - Math.abs(t - landing(i, count)) / FLAT);
      const quick = clamp(Math.hypot(next.x - at.x, next.y - at.y) / (near * 6000)) * (1 - flat);
      const long = Math.exp(DRAWN * quick);
      const [wide, high] = flat > 0 ? [1 + 0.3 * flat, 1 - 0.28 * flat] : [long, 1 / long];
      return {
        x: at.x + shift,
        // It stands on its foot; in flight it turns about its middle.
        y: at.y - (size / 2) * (flat > 0 ? high : 1) + gone * (900 - floor + size),
        width: size * wide,
        height: size * high,
        angle: flat > 0 || quick < 0.01 ? 0 : (Math.atan2(next.y - at.y, next.x - at.x) * 180) / Math.PI,
        light: gone < 1 ? light : 0
      };
    }
  };
}
