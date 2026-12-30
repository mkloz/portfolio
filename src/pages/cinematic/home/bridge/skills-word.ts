import { type GlassBox, outlineShape } from '@/components/glass/glass-box';
import { CAPITAL, outlineLetter } from '@/components/motion/letter-outline';
import { easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import { STAGE_WIDTH } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';
import { findSecret, foundSecrets } from '@/lib/secrets';

import { opacity, style } from '../frame-dom';
import type { WordCuts } from './word-cuts';
import { landedOn, runAt, runLasts, type WordPlaces } from './word-run';

// "Skills.", in the middle of the screen. The group that the matching found turns into it (process/group-word.ts).
// While it stands white its letters rise to the pointer and can be cut in two (word-cuts.ts), and its full stop can be
// sent running over them. Then it goes dark and stands behind the ribbons until they fall. Lengths are in stage
// units.

export const WORD = 'Skills';
const FACE = "'Cinematic Anton'";
/** Where its capitals stand in a line one em high, in ems, and how high they are. */
const BASELINE = 0.9235;
const HEIGHT = 320;
/** The full stop's width at the end of the word, and the room before it, as shares of a capital's height. */
const STOP = 0.17;
const STOP_ROOM = 0.05;

/** How bright it stays behind the ribbons, and how far it shifts with the pointer there. */
const BEHIND = 0.11;
const GIVES = 16;

/** A letter comes up this far to the pointer, and those beside it less. */
const RISES = 12;
const NEAR = 120;
/** How quickly a letter answers, and how much it wobbles; and how hard the full stop comes down on it, a second. */
const KEY = [19, 0.36] as const;
const STAMPS = 620;
/** Drawn out this much along its way, where it is quickest. */
const DRAWN = 0.2;
const FASTEST = 2600;
/** Room for the glass round a letter. */
const ROOM = 8;
/** Left alone for so long, in seconds, and again so much later, a stroke goes through it by itself until the visitor has
 * made one. */
const SHOWS_AFTER = 1.5;
const SHOWS_AGAIN = 6;
const SHOWS_MOST = 3;

/** The word as type: where each letter begins, the size and the line it stands on, and its full stop. */
export interface WordType {
  readonly letters: readonly { readonly char: string; readonly x: number }[];
  readonly size: number;
  readonly floor: number;
  readonly stop: Point & { readonly size: number };
}

/** The full stop as it is drawn: its middle, its box, how it is turned and how bright it is. */
interface DrawnStop extends Point {
  readonly width: number;
  readonly height: number;
  readonly angle: number;
  readonly light: number;
}

export function createSkillsWord(root: HTMLElement) {
  const letters = Array.from(root.querySelectorAll<HTMLElement>('span'), (element) => ({
    element,
    char: (element.textContent ?? '').toUpperCase(),
    left: 0,
    width: 0,
    /** How far down it is. */
    down: spring()
  }));
  let type: WordType | null = null;
  let places: WordPlaces = { letters: letters.map(() => 720), stop: 720, floor: 620, capital: HEIGHT };
  /** It stands white and answers. */
  let ready = false;
  let cuts: WordCuts | null = null;
  let asked = false;
  /** Seconds it has stood there without a press, and how often it has shown what can be done. */
  let stands = 0;
  let shows = 0;
  /** Seconds since the full stop set off, or null while it is in its place. */
  let runs: number | null = null;
  let outline: GlassBox | null = null;

  const under = ({ x, y }: Point) =>
    ready && y > places.floor - places.capital - 2 * ROOM && y < places.floor + ROOM
      ? letters.findIndex(({ left, width }) => x >= left && x < left + width)
      : -1;

  /** Moves the keys on by a frame. Returns whether any is still moving. */
  const play = (dt: number, pointer: Point | null) => {
    let moving = runs !== null;
    if (runs !== null) {
      const before = runs;
      runs += dt;
      for (const letter of landedOn(before, runs, letters.length)) letters[letter].down.speed += STAMPS;
      if (runs >= runLasts(letters.length)) runs = null;
    }
    const over = pointer && under(pointer) >= 0 ? pointer.x : null;
    letters.forEach(({ left, width, down }) => {
      const away = over === null ? Infinity : (over - left - width / 2) / NEAR;
      const target = -RISES * Math.exp(-(away ** 2));
      pull(down, target, ...KEY, dt);
      if (!rested(down, target, 0.05)) moving = true;
    });
    return moving;
  };

  /** The glass round the letter under the pointer. */
  const glassOn = ({ pointer, geometry: { scale, clientRect } }: HomeFrame) => {
    const index = under(pointer.stage);
    const letter = letters[index];
    if (!letter || cuts?.cut(index)) return null;
    const line = outlineLetter(letter.char, FACE, letter.width * scale, HEIGHT * scale, ROOM);
    if (!line) return null;
    const top = places.floor - HEIGHT + letter.down.value;
    return outlineShape(line, clientRect.left + letter.left * scale, clientRect.top + top * scale, 'panel', ROOM);
  };

  return {
    /** Lays the word out, with its full stop, in the middle. */
    measure() {
      const size = HEIGHT / CAPITAL;
      root.style.fontSize = `${size.toFixed(1)}px`;
      const width = root.offsetWidth + (STOP_ROOM + STOP) * HEIGHT;
      const left = Number((720 - width / 2).toFixed(1));
      const floor = 450 + HEIGHT / 2;
      root.style.left = `${left}px`;
      root.style.top = `${(floor - size * BASELINE).toFixed(1)}px`;
      // To a fraction of a pixel, which `offsetLeft` does not have: what becomes the word is swapped for it unseen.
      const from = root.getBoundingClientRect().left;
      const drawn = (root.parentElement?.getBoundingClientRect().width ?? STAGE_WIDTH) / STAGE_WIDTH || 1;
      for (const letter of letters) {
        const box = letter.element.getBoundingClientRect();
        letter.left = left + (box.left - from) / drawn;
        letter.width = box.width / drawn;
      }
      const stop = STOP * HEIGHT;
      places = {
        letters: letters.map((letter) => letter.left + letter.width / 2),
        stop: left + width - stop / 2,
        floor,
        capital: HEIGHT
      };
      type = {
        letters: letters.map((letter) => ({ char: letter.char, x: letter.left })),
        size,
        floor,
        stop: { x: places.stop, y: floor - stop / 2, size: stop }
      };
    },
    type: () => type,
    outline: () => outline,
    /** Whether its full stop can be pressed. */
    answers: () => ready && runs === null,
    /** The pointer goes down here, on the stage: whether a cut can begin. It may begin beside the word. */
    press(at: Point) {
      if (!ready || !cuts || at.y < places.floor - 2 * places.capital || at.y > places.floor + places.capital)
        return false;
      stands = 0;
      cuts.down(at);
      return true;
    },
    draw(at: Point) {
      cuts?.move(at);
    },
    letGo() {
      cuts?.up();
    },
    /** What the cuts are made with comes after the film, which starts without it. */
    prepare() {
      if (asked) return;
      asked = true;
      void import('./word-cuts').then(
        ({ createWordCuts }) => {
          cuts ??= createWordCuts(
            root,
            () => ({
              letters,
              floor: places.floor,
              capital: places.capital,
              inset: (type?.size ?? 0) * BASELINE - places.capital
            }),
            () => findSecret('cut')
          );
        },
        () => undefined
      );
    },
    /** Sends the full stop over the letters. */
    run() {
      if (ready) runs ??= 0;
    },

    /** Paints the letters and says how the full stop is to be drawn; null while there is no word. */
    paint(frame: HomeFrame): { readonly stop: DrawnStop; readonly moving: boolean } | null {
      const { t, dt, pointer, reducedMotion } = frame;
      const shown = t >= K.word[0];
      const back = easeSegment(t, K.wordBack);
      const leaves = (i: number) => segmentProgress(t, K.fall[0] + i * 0.02, K.fall[0] + 0.24 + i * 0.02) ** 2;
      const light = lerp(1, BEHIND, back);
      opacity(root, shown && leaves(letters.length - 1) < 1 ? light : 0);
      ready = shown && back < 0.4 && !reducedMotion;
      if (!ready) {
        runs = null;
        stands = 0;
        cuts?.clear();
      }
      let moving = shown && play(dt, pointer.on ? pointer.stage : null);
      if (ready && cuts) {
        stands += Math.min(dt, 0.1);
        if (shows < SHOWS_MOST && !foundSecrets().includes('cut')) {
          if (stands > (shows ? SHOWS_AGAIN : SHOWS_AFTER)) {
            stands = 0;
            shows++;
            cuts.show();
          } else moving = true;
        }
        if (cuts.step(dt, (i) => letters[i].down.value)) moving = true;
      }
      outline = ready && pointer.on ? glassOn(frame) : null;
      if (!shown) return null;

      const shift = reducedMotion ? 0 : -pointer.smoothed.x * GIVES * back;
      style(root, 'transform', shift ? `translateX(${shift.toFixed(1)}px)` : 'none');
      const { floor, stop, capital } = places;
      letters.forEach(({ element, down }, i) => {
        // A little past its own height, so that nothing of it is left over the floor.
        const y = down.value + leaves(i) * 1.04 * capital;
        style(element, 'transform', y ? `translateY(${y.toFixed(2)}px)` : 'none');
        style(element, 'visibility', cuts?.cut(i) ? 'hidden' : 'inherit');
      });

      const size = STOP * capital;
      const gone = leaves(letters.length);
      const at = runs === null ? { x: stop, y: floor } : runAt(runs, places);
      const near = 0.004;
      const next = runs === null ? at : runAt(runs + near, places);
      const speed = Math.hypot(next.x - at.x, next.y - at.y) / near;
      const long = Math.exp(DRAWN * Math.min(1, speed / FASTEST));
      return {
        moving,
        stop: {
          x: at.x + shift,
          y: at.y - size / 2 + gone * (900 - floor + size),
          width: size * long,
          height: size / long,
          angle: speed ? (Math.atan2(next.y - at.y, next.x - at.x) * 180) / Math.PI : 0,
          light: gone < 1 ? light : 0
        }
      };
    }
  };
}
