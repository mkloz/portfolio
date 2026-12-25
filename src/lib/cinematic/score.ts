import { clamp, lerp } from './easing';

/**
 * The film as a score. Its scenes are drawn from a time of their own (timeline.ts); here stands which scene plays when,
 * at what pace, and which way. Beats follow each other down the page, each so many thousand pixels long. A part that a
 * beat does not name stays where the last beat left it.
 */
export interface Parts {
  /** The first screen, and its cards on their way to the projects (0 to 1). */
  readonly hero: number;
  readonly cards: number;
  readonly reel: number;
  /** The drop, the strips and the paragraph. */
  readonly bridge: number;
  /** Findafew's picture leaves its strip and grows to the app (0 to 1). */
  readonly arrive: number;
  /** How the build's sheets stand, and how far the app on them is made. */
  readonly stack: number;
  readonly app: number;
  /** The group that the matching found becomes the word of the skills (0 to 1). */
  readonly turns: number;
  readonly word: number;
  readonly skills: number;
}
type Span = readonly [from: number, to: number];
type Beat = Partial<Record<keyof Parts, Span>> & {
  readonly name: string;
  readonly long: number;
  /** The film's own time through it: every moment has one, and no two beats share any. */
  readonly at: Span;
};

const still = (t: number): Span => [t, t];
const last = (from: number, to: number) => ({ at: [from, to], word: [from, to], skills: [from, to] }) as const;

// The lengths are set so that the picture moves about as much for a turn of the wheel everywhere: a beat in which much
// happens is long, and one in which nothing does is short.
export const SCORE: readonly Beat[] = [
  { name: 'top', long: 0.25, at: [0, 0.2], hero: [0, 0.2] },
  {
    name: 'gather',
    long: 0.45,
    at: [0.2, 0.8],
    hero: [0.2, 0.8],
    cards: [0, 0.38],
    app: still(8),
    stack: still(5.43)
  },
  // The words of the list begin while the first picture lands.
  { name: 'fly', long: 0.6, at: [0.8, 0.85], hero: [0.8, 1.1], cards: [0.38, 0.88], reel: [8, 8.6] },
  { name: 'land', long: 0.15, at: [8.41, 8.91], cards: [0.88, 1], reel: [8.6, 8.91] },
  { name: 'work', long: 1.6, at: [8.91, 11.21], reel: [8.91, 11.21] },
  { name: 'last', long: 0.06, at: [11.21, 11.25], reel: [11.21, 11.25] },
  { name: 'drop', long: 0.3, at: [11.25, 11.5], reel: [11.25, 11.5], bridge: [11.25, 11.5] },
  { name: 'splash', long: 1.1, at: [11.5, 12.12], reel: [11.5, 12.12], bridge: [11.5, 12.12] },
  { name: 'read', long: 0.65, at: [12.12, 12.45], bridge: [12.12, 12.45] },
  { name: 'leave', long: 0.12, at: [12.45, 12.5], bridge: [12.45, 12.5] },
  // Behind the screens: one of them comes forward and opens.
  { name: 'arrive', long: 0.9, at: [1.5, 2.5], bridge: [12.5, 12.7], arrive: [0, 1] },
  { name: 'stands', long: 0.05, at: [2.5, 2.6] },
  { name: 'tips', long: 0.14, at: [2.6, 2.8], stack: [5.43, 5.27] },
  { name: 'apart', long: 0.8, at: [2.8, 3.2], stack: [5.27, 5] },
  { name: 'layers', long: 0.34, at: [3.2, 3.3], stack: [5, 4.88] },
  { name: 'lift', long: 0.3, at: [3.3, 3.5], stack: [4.88, 4.6] },
  // Then in, once, to what is at the heart of it. There is no way back out: the six people it finds are the six letters
  // of the next section.
  { name: 'enter', long: 0.5, at: [3.72, 3.96], stack: [3.72, 3.96] },
  { name: 'match', long: 0.5, at: [3.96, 4.42], stack: [3.96, 4.42] },
  { name: 'few', long: 0.16, at: [4.42, 4.44] },
  { name: 'turns', long: 0.9, at: [4.44, 4.6], turns: [0, 1] },
  { name: 'word', long: 0.26, at: [13.18, 13.26], word: [13.2, 13.26] },
  { name: 'ribbons', long: 0.7, at: [13.26, 13.95], word: [13.26, 13.95], skills: [13.26, 13.95] },
  { name: 'skills', long: 1.3, ...last(13.95, 15.4), stack: still(0), app: still(0) },
  { name: 'fall', long: 1.5, ...last(15.4, 16.4) },
  { name: 'contact', long: 0.4, ...last(16.4, 16.9) }
];

const STARTS = SCORE.reduce<number[]>((starts, { long }) => [...starts, starts[starts.length - 1] + long], [0]);
export const SCORE_END = Number(STARTS[SCORE.length].toFixed(4));

/** Where a beat begins, or how far along it a share of it is, in thousand pixels. */
export function beatAt(name: string, share = 0) {
  const i = SCORE.findIndex((beat) => beat.name === name);
  return STARTS[i] + share * SCORE[i].long;
}

function place(units: number) {
  let i = 0;
  while (i < SCORE.length - 1 && units >= STARTS[i + 1]) i++;
  return { i, share: clamp((units - STARTS[i]) / SCORE[i].long) };
}

const NAMES = ['hero', 'cards', 'reel', 'bridge', 'arrive', 'stack', 'app', 'turns', 'word', 'skills'] as const;

/** A part's way through the score, in runs: each goes on from where the one before it stopped, but for a cut. */
interface Run {
  readonly from: number;
  readonly to: number;
  readonly at: number[];
  readonly value: number[];
  readonly slope: number[];
}
/** Two beats at different paces would meet in a jolt. So the pace changes little by little across them: a monotone cubic
 * through the beats' ends, which never passes a value and turns back. Next to a rest it sets off and arrives gently. */
function smoothed(at: number[], value: number[]): number[] {
  const pace = at.slice(1).map((x, i) => (value[i + 1] - value[i]) / (x - at[i]));
  return at.map((_, i) => {
    if (i === 0) return pace[0] ?? 0;
    if (i === pace.length) return pace[i - 1];
    const [before, after] = [pace[i - 1], pace[i]];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}
/** The reel is a dial that clicks from project to project (detent.ts), at even steps. */
const EVEN: readonly (keyof Parts)[] = ['reel'];

function runsOf(name: keyof Parts): Run[] {
  const runs: { at: number[]; value: number[] }[] = [];
  let last = 0;
  SCORE.forEach((beat, i) => {
    const [from, to] = beat[name] ?? [last, last];
    if (!runs.length || Math.abs(from - last) > 1e-9) runs.push({ at: [STARTS[i]], value: [from] });
    const run = runs[runs.length - 1];
    run.at.push(STARTS[i + 1]);
    run.value.push(to);
    last = to;
  });
  return runs.map((run) => ({
    ...run,
    from: run.at[0],
    to: run.at[run.at.length - 1],
    slope: EVEN.includes(name) ? [] : smoothed(run.at, run.value)
  }));
}
const RUNS = Object.fromEntries(NAMES.map((name) => [name, runsOf(name)])) as Record<keyof Parts, Run[]>;

function along({ at, value, slope }: Run, units: number): number {
  let i = 0;
  while (i < at.length - 2 && units >= at[i + 1]) i++;
  const long = at[i + 1] - at[i];
  const s = clamp((units - at[i]) / long);
  if (!slope.length) return lerp(value[i], value[i + 1], s);
  const [s2, s3] = [s * s, s * s * s];
  return (
    value[i] * (2 * s3 - 3 * s2 + 1) +
    value[i + 1] * (3 * s2 - 2 * s3) +
    long * (slope[i] * (s3 - 2 * s2 + s) + slope[i + 1] * (s3 - s2))
  );
}

export function partsAt(units: number): Parts {
  const entries = NAMES.map((name) => {
    const runs = RUNS[name];
    return [name, along(runs.find(({ to }) => units < to) ?? runs[runs.length - 1], units)];
  });
  return Object.fromEntries(entries) as unknown as Parts;
}

/** The film's own time at a place in the score, and the place of a time; one that is not in the score has the nearest. */
export function timeAt(units: number) {
  const { i, share } = place(units);
  return lerp(...SCORE[i].at, share);
}
export function unitsAt(time: number) {
  let nearest = 0;
  let away = Infinity;
  SCORE.forEach(({ at: [from, to], long }, i) => {
    const off = Math.max(from - time, time - to, 0);
    if (off >= away) return;
    away = off;
    nearest = STARTS[i] + long * clamp((time - from) / (to - from));
  });
  return nearest;
}

/** Without motion the film stands still at these times, one after the other, and cuts from each to the next. */
const RESTS = [0, 8.91, 9.37, 9.83, 10.29, 10.75, 11.21, 12.45, 2.55, 3.25, 4.43, 13.22, 14.8, 16.9].map(unitsAt);
/** A scroll that is this near to a place has reached it: the page counts in whole pixels. */
const REACHED = 0.002;
export const restAt = (units: number) => RESTS.filter((rest) => rest <= units + REACHED).at(-1) ?? 0;
