import { clamp } from '@/lib/cinematic/easing';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import type { Point } from '@/lib/cinematic/types';

// The letters of "Skills" are cut where they are pressed, and along the way of a pointer that is drawn through them: the
// two parts of a letter come apart along the cut, slip past each other and close again. One stroke through them all
// takes the top off the whole word: it flies up, turns over and comes down on its place. Lengths are in stage units,
// times in seconds.

/** A letter in its place on the stage: its box is a capital high and stands on the floor of the word. */
export interface CutLetter {
  readonly element: HTMLElement;
  readonly char: string;
  readonly left: number;
  readonly width: number;
}
export interface CutWord {
  readonly letters: readonly CutLetter[];
  readonly floor: number;
  readonly capital: number;
  /** Where the capitals stand in their elements, from the top of those. */
  readonly inset: number;
}

/** A stroke has to go this far through a letter to be a cut; a press cuts it along a line tilted this much at most. */
const THROUGH = 26;
const TILT = 0.55;
/** How far the parts come apart and slip, how quickly at first, and for how long they stay so. */
const APART = 17;
const SLIPS = 15;
const KICK = 760;
const OPEN_S = 0.62;
const OPENS = [21, 0.5] as const;
const CLOSES = [15, 0.62] as const;
const TURNS = 2.6;
/** The tops thrown up: how quickly, each this much after the one before, and how much of that a landing gives back. */
const THROWN = 1720;
const GROUND = 4600;
const LAG = 0.045;
const BOUNCES = 0.3;
const FLIGHT_S = (2 * THROWN) / GROUND;
/** The film shows how it is done: a stroke this slight. */
const SHOWN_SHARE = 0.42;
const FAR = 4000;

interface Cut {
  readonly halves: readonly [HTMLElement, HTMLElement];
  /** Along the cut, and across it from the lower part to the upper. */
  readonly along: Point;
  readonly across: Point;
  readonly open: ReturnType<typeof spring>;
  readonly size: number;
  readonly turns: number;
  age: number;
  /** Seconds since its top was thrown up; negative while it waits for its turn, null while it is not. */
  thrown: number | null;
}

export interface WordCuts {
  /** The pointer goes down here, and on to here; or lets go. */
  down(at: Point): void;
  move(at: Point): void;
  up(): void;
  /** Whether a letter is in two parts, so that the word leaves it out. */
  cut(index: number): boolean;
  /** A stroke through the word by itself, to show what can be done. */
  show(): void;
  /** One frame on, each letter so far down on its place; true while anything moves. */
  step(dt: number, down: (index: number) => number): boolean;
  clear(): void;
}

/** Where the line from a to b goes through a letter's box, or null. */
export function through(a: Point, b: Point, left: number, top: number, width: number, height: number) {
  let [enters, leaves] = [0, 1];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  for (const [from, by, low, high] of [
    [a.x, dx, left, left + width],
    [a.y, dy, top, top + height]
  ]) {
    if (!by) {
      if (from < low || from > high) return null;
      continue;
    }
    const [one, two] = [(low - from) / by, (high - from) / by];
    enters = Math.max(enters, Math.min(one, two));
    leaves = Math.min(leaves, Math.max(one, two));
  }
  if (enters >= leaves) return null;
  const at = (share: number): Point => ({ x: a.x + dx * share, y: a.y + dy * share });
  return [at(enters), at(leaves)] as const;
}

export function createWordCuts(root: HTMLElement, word: () => CutWord, onAll: () => void): WordCuts {
  const cuts = new Map<number, Cut>();
  /** The stroke that is being drawn: where it was last, where it came into each letter, and which it has cut. */
  let stroke: { last: Point; readonly into: Map<number, Point>; readonly done: Set<number>; from: Point } | null = null;
  let cutting = 0;
  const layer = root.parentElement ?? root;

  /** A blade flashes along the cut and beyond it. */
  const flash = (a: Point, b: Point, beyond: number) => {
    const blade = document.createElement('i');
    blade.className = 'cin-blade';
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const long = Math.hypot(dx, dy) || 1;
    blade.style.width = `${long + 2 * beyond}px`;
    blade.style.transform = `translate(${a.x - (dx / long) * beyond}px,${a.y - (dy / long) * beyond}px) rotate(${Math.atan2(dy, dx)}rad)`;
    layer.append(blade);
    const goes = blade.animate(
      [
        { clipPath: 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0 0 0 0)', offset: 0.42 },
        { clipPath: 'inset(0 0 0 100%)' }
      ],
      { duration: 320, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' }
    );
    goes.onfinish = goes.oncancel = () => blade.remove();
  };

  const make = (index: number, a: Point, b: Point, share: number) => {
    const { letters, floor, capital, inset } = word();
    const { element, char, left } = letters[index];
    const top = floor - capital - inset;
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // The cut runs from left to right, whichever way it was drawn, so that the upper part is the first.
    const way = b.x >= a.x ? 1 : -1;
    const along = { x: (way * (b.x - a.x)) / long, y: (way * (b.y - a.y)) / long };
    const across = { x: along.y, y: -along.x };
    const at = { x: a.x - left, y: a.y - top };
    const side = (sign: number) =>
      [
        [-FAR, 0],
        [FAR, 0],
        [FAR, FAR],
        [-FAR, FAR]
      ]
        .map(([s, d]) => {
          const x = at.x + along.x * s + across.x * d * sign;
          const y = at.y + along.y * s + across.y * d * sign;
          return `${x.toFixed(1)}px ${y.toFixed(1)}px`;
        })
        .join();
    const half = (sign: number) => {
      const node = document.createElement('b');
      node.textContent = char;
      node.setAttribute('aria-hidden', 'true');
      node.style.left = `${element.offsetLeft}px`;
      node.style.clipPath = `polygon(${side(sign)})`;
      // It turns round the middle of the cut.
      node.style.transformOrigin = `${(a.x + b.x) / 2 - left}px ${(a.y + b.y) / 2 - top}px`;
      root.append(node);
      return node;
    };
    const cut: Cut = {
      halves: [half(1), half(-1)],
      along: { x: along.x * way, y: along.y * way },
      across,
      open: spring(),
      size: share,
      turns: TURNS * (index % 2 ? 1 : -1),
      age: 0,
      thrown: null
    };
    cut.open.speed = KICK / APART;
    cuts.set(index, cut);
  };

  /** Cuts a letter from one point to another, or drives its parts open again. */
  const cutThrough = (index: number, a: Point, b: Point, share = 1) => {
    const before = cuts.get(index);
    if (before) {
      if (before.thrown !== null) return;
      before.open.speed += KICK / APART;
      before.age = 0;
    } else make(index, a, b, share);
  };
  const boxOf = ({ left, width }: CutLetter) => {
    const { floor, capital } = word();
    return [left, floor - capital, width, capital] as const;
  };
  const under = ({ x, y }: Point) =>
    word().letters.findIndex((letter) => {
      const [left, top, width, height] = boxOf(letter);
      return x >= left && x < left + width && y >= top && y <= top + height;
    });
  const throwTops = () => {
    [...cuts.entries()]
      .sort(([a], [b]) => a - b)
      .forEach(([, cut], i) => {
        cut.thrown = -i * LAG;
      });
  };

  return {
    down(at) {
      stroke = { last: at, from: at, into: new Map(), done: new Set() };
      const index = under(at);
      if (index >= 0) stroke.into.set(index, at);
    },
    move(at) {
      if (!stroke) return;
      const { last, into, done, from } = stroke;
      word().letters.forEach((letter, i) => {
        if (done.has(i)) return;
        const part = through(last, at, ...boxOf(letter));
        if (part && !into.has(i)) into.set(i, part[0]);
        const start = into.get(i);
        // It is cut as the pointer comes out on the other side.
        if (!start || under(at) === i) return;
        const end = part?.[1] ?? last;
        if (Math.hypot(end.x - start.x, end.y - start.y) < THROUGH) {
          into.delete(i);
          return;
        }
        done.add(i);
        cutThrough(i, start, end);
      });
      stroke.last = at;
      if (done.size > cutting) flash(from, at, 40);
      cutting = done.size;
      if (done.size < word().letters.length) return;
      throwTops();
      stroke = null;
      cutting = 0;
      onAll();
    },
    up() {
      if (!stroke) return;
      const { last, into, done, from } = stroke;
      stroke = null;
      cutting = 0;
      const index = under(last);
      if (done.size || index < 0) return;
      const { left, width } = word().letters[index];
      // Drawn part of the way it cuts that way; only pressed, along a line that leans with the place it was hit.
      const start = into.get(index) ?? from;
      const drawn = Math.hypot(last.x - start.x, last.y - start.y) >= THROUGH;
      const angle = drawn
        ? Math.atan2(last.y - start.y, last.x - start.x)
        : -TILT * (clamp((last.x - left) / width) * 2 - 1) - 0.12;
      const reach = (sign: number): Point => ({
        x: last.x + Math.cos(angle) * sign * width * 0.62,
        y: last.y + Math.sin(angle) * sign * width * 0.62
      });
      cutThrough(index, reach(-1), reach(1));
      flash(reach(-1), reach(1), 26);
    },
    cut: (index) => cuts.has(index),
    show() {
      const { letters, floor, capital } = word();
      if (stroke || cuts.size) return;
      const [first, last] = [letters[0], letters[letters.length - 1]];
      const a = { x: first.left - 90, y: floor - capital * 0.36 };
      const b = { x: last.left + last.width + 90, y: floor - capital * 0.66 };
      letters.forEach((letter, i) => {
        const part = through(a, b, ...boxOf(letter));
        if (part) cutThrough(i, part[0], part[1], SHOWN_SHARE);
      });
      flash(a, b, 30);
    },
    step(dt, down) {
      if (!cuts.size) return !!stroke;
      for (const [index, cut] of cuts) {
        cut.age += dt;
        const opens = cut.age < OPEN_S || cut.thrown !== null;
        const [rate, damping] = opens ? OPENS : CLOSES;
        pull(cut.open, opens ? 1 : 0, rate, damping, dt);
        let [flies, spins] = [0, 0];
        if (cut.thrown !== null) {
          cut.thrown += dt;
          const s = cut.thrown;
          const second = BOUNCES * FLIGHT_S;
          if (s > 0 && s < FLIGHT_S) {
            flies = THROWN * s - (GROUND * s * s) / 2;
            // Once over in the air, and flat again as it lands.
            spins = 360 * Math.sign(cut.turns) * (s / FLIGHT_S);
          } else if (s >= FLIGHT_S && s < FLIGHT_S + second)
            flies = BOUNCES * THROWN * (s - FLIGHT_S) - (GROUND * (s - FLIGHT_S) ** 2) / 2;
          else if (s >= FLIGHT_S + second) {
            cut.thrown = null;
            cut.age = OPEN_S;
          }
        }
        if (!opens && rested(cut.open, 0, 0.004)) {
          for (const half of cut.halves) half.remove();
          cuts.delete(index);
          continue;
        }
        const { along, across, size } = cut;
        const open = cut.open.value * size;
        cut.halves.forEach((half, i) => {
          const sign = i ? -1 : 1;
          const x = across.x * sign * open * (APART / 2) + along.x * sign * open * SLIPS;
          const y = across.y * sign * open * (APART / 2) + along.y * sign * open * SLIPS + down(index);
          const [up, over] = i ? [0, 0] : [flies, spins];
          half.style.transform = `translate(${x.toFixed(2)}px,${(y - up).toFixed(2)}px) rotate(${(sign * cut.turns * open + over).toFixed(2)}deg)`;
        });
      }
      return true;
    },
    clear() {
      stroke = null;
      cutting = 0;
      for (const { halves } of cuts.values()) for (const half of halves) half.remove();
      cuts.clear();
    }
  };
}
