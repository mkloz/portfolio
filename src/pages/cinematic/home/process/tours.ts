import { clamp, easeInOutCubic, lerp, smoothstep } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';

import { TRAFFIC_SECONDS } from './traffic';

/**
 * A layer of the build that is pressed plays what is behind it: the tables, the matching, the calls, or the app being
 * made and shipped. These are scenes of the film like any other, drawn from a time (timeline.ts); here a clock runs
 * through them instead of the scroll, and then puts the stack back as it stood.
 */

/** The boards from the lowest to the one on top, as everywhere in the stack. */
export type Layer = 0 | 1 | 2 | 3;

export interface Clocks {
  /** The time the stack is drawn from, and the one the app on it is drawn from. */
  readonly stack: number;
  readonly app: number;
  /** For how many seconds requests have been going through the stack, 0 when none do, and how near the camera has come
   * to the routes they come in by, 0 to 1 (traffic.ts). */
  readonly calls: number;
  readonly near: number;
  /** How dark the stack is, 0 to 1. */
  readonly veil: number;
}
/** What the scroll has the stack and the app stand at. */
export type Standing = Pick<Clocks, 'stack' | 'app'>;

type Span = readonly [from: number, to: number];
/** A leg runs for so many seconds from one time to another. `HERE` is where the scroll has the stack stand. */
interface Leg extends Partial<Record<keyof Clocks, Span>> {
  readonly seconds: number;
  /** It runs evenly, rather than setting off and arriving gently. */
  readonly even?: boolean;
  /** It holds still for the visitor to take something in hand. */
  readonly holds?: boolean;
}
const HERE = Number.NaN;

const [BEFORE, AFTER, CLOSED] = [K.api[1], K.uiDrop[0], K.flat[1]];
/** The app is finished; it has its address but no colour yet; and it is drawn, but has not been let out. */
const FINISHED = 8;
const PALE = K.shipOut[1];
const MADE = 6.115;
/** Its blank screen is drawn by the end of the wires, and looks the same until here. */
const DRAWN = K.bar[0];
/** The tables are all there, and none is. */
const READ = 2.16;
const UNREAD = 0.86;
/** Nothing stands on their board yet. */
const ALONE = K.mods[0];
/** The checks run, and any of them can be broken. */
const CHECKED = 6.86;
/** For so long a thing that was sought stands still. */
const SOUGHT = 14;

const still = (time: number): Span => [time, time];

// Without the interface on it the stack looks the same before the matching and after it, so it can change over there.
const lifts: Leg = { seconds: 0.75, stack: [HERE, AFTER] };
const lands: Leg = { seconds: 0.9, stack: [AFTER, HERE] };

// What stands on the tables is lifted off them, and they go into the dark, to come out of it one by one.
const tablesCome = (seconds: number): readonly Leg[] => [
  { ...lifts, seconds: 0.6 },
  { seconds: 0.7, stack: [BEFORE, ALONE] },
  { seconds: 0.4, stack: still(ALONE), veil: [0, 1] },
  { seconds, stack: [UNREAD, READ], veil: still(0), even: true }
];
const tablesGo: readonly Leg[] = [
  { seconds: 1.7, stack: [READ, K.zoom[0] - 0.02], even: true },
  { seconds: 1.3, stack: [K.zoom[0] - 0.02, K.zoom[1]] },
  { seconds: 1.6, stack: [K.zoom[1], BEFORE] },
  lands
];
const appCloses: readonly Leg[] = [
  { seconds: 1.1, stack: [HERE, CLOSED] },
  { seconds: 0.6, app: [K.sweep[1], PALE] }
];
/** Its checks run at this pace, in seconds for each unit of the film's time. */
const SHIPS = 6.6;
const ships = (from: number, to: number, pace = SHIPS): Leg => ({
  seconds: pace * (to - from),
  app: [from, to],
  even: true
});
const appGoesLive: readonly Leg[] = [
  { seconds: 1.1, app: [K.panelOut[0], K.live] },
  { seconds: 1.5, app: [K.live, FINISHED], even: true },
  { seconds: 1.2, stack: [CLOSED, HERE] }
];

const TOURS: Record<Layer, readonly Leg[]> = {
  0: [...tablesCome(5.8), ...tablesGo],
  1: [
    lifts,
    { seconds: 1.7, stack: K.matchIn },
    { seconds: 7.5, stack: [K.matchIn[1], K.match[1] - 0.001], even: true },
    // Its controls are there now, so it waits.
    { seconds: Infinity, stack: still(K.match[1] - 0.001), holds: true }
  ],
  2: [
    { ...lifts, seconds: 0.9, near: [0, 0.55] },
    // From here on it goes by itself, and the camera comes the rest of the way meanwhile.
    { seconds: TRAFFIC_SECONDS, stack: still(BEFORE), calls: [0, TRAFFIC_SECONDS], near: [0.55, 1], even: true },
    { ...lands, seconds: 1.1, near: [1, 0] }
  ],
  3: [
    ...appCloses,
    { seconds: 0.9, app: [MADE, DRAWN] },
    { seconds: 0.4, app: [K.wires[1], K.wires[0]] },
    { seconds: 1.3, app: K.wires, even: true },
    { seconds: 4.8, app: [DRAWN, MADE], even: true },
    { seconds: 1, app: [MADE, K.ship0] },
    ships(K.ship0, K.panelOut[0]),
    ...appGoesLive
  ]
};
/** The same for someone who came for the thing that is hidden there (lib/secrets.ts): straight to it, and then it stands
 * still for a while. */
const TO_THE_SECRET: Partial<Record<Layer, readonly Leg[]>> = {
  0: [...tablesCome(2.4), { seconds: SOUGHT, stack: still(READ), holds: true }, ...tablesGo],
  3: [
    ...appCloses,
    { seconds: 0.6, app: [MADE, K.ship0] },
    ships(K.ship0, CHECKED, 4.2),
    { seconds: SOUGHT, app: still(CHECKED), holds: true },
    ships(CHECKED, K.panelOut[0]),
    ...appGoesLive
  ]
};

/** The way back from wherever it is, when the visitor has seen enough. */
function wayBack(layer: Layer, { stack, app, veil, calls, near }: Clocks): readonly Leg[] {
  if (layer === 3) {
    const opens: Leg = { seconds: 0.9, stack: [stack, HERE] };
    if (app >= PALE) return [{ seconds: 0.4, app: [app, FINISHED] }, opens];
    const goes: Leg = { seconds: 0.6, app: [app < DRAWN ? DRAWN : app, app > MADE ? PALE : MADE] };
    return [goes, { seconds: 0.45, app: [PALE, FINISHED] }, opens];
  }
  // Still lifting off, or landing.
  if (stack >= AFTER) return [{ seconds: 0.5, stack: [stack, HERE], near: [near, 0] }];
  const settles: Leg = { ...lands, seconds: 0.7 };
  if (layer === 0) return [{ seconds: 1, stack: [stack, BEFORE], veil: [veil, 0] }, settles];
  // What is on its way goes on while it fades with the camera.
  if (layer === 2) return [{ ...settles, near: [near, 0], calls: [calls, calls + 0.7] }];
  if (stack < K.matchIn[1]) return [{ seconds: 0.6, stack: [stack, K.matchIn[0]] }, settles];
  return [{ seconds: 0.3, stack: [stack, K.match[1]] }, { seconds: 1.1, stack: K.matchOut }, settles];
}

/** So far has the page to be scrolled, in thousand pixels, for a visitor to have moved on. For so many seconds after a
 * press the page may still be coming to rest. */
const MOVED_ON = 0.04;
const RESTS = 0.6;

const lengthOf = (legs: readonly Leg[]) =>
  legs.reduce((sum, { seconds }) => sum + (Number.isFinite(seconds) ? seconds : 0), 0);

export function createTour() {
  let playing: {
    readonly layer: Layer;
    legs: readonly Leg[];
    leg: number;
    /** Seconds into this leg, and in all the legs before it. */
    seconds: number;
    before: number;
    clocks: Clocks;
    leaving: boolean;
    from: number;
  } | null = null;

  const leave = () => {
    if (!playing || playing.leaving) return;
    playing.legs = wayBack(playing.layer, playing.clocks);
    playing.leg = playing.seconds = playing.before = 0;
    playing.leaving = true;
  };

  return {
    get layer(): Layer | null {
      return playing?.layer ?? null;
    },
    /** Whether it is on its way back. */
    get leaving() {
      return playing?.leaving ?? false;
    },
    /** Whether it stands still for the visitor. */
    get holds() {
      return playing?.legs[playing.leg].holds ?? false;
    },
    /** How much of it has played, 0 to 1. */
    get played() {
      return playing ? clamp((playing.before + playing.seconds) / lengthOf(playing.legs)) : 0;
    },
    /** `units` is where the page is scrolled to. `sought`: the visitor came for what is hidden in it. */
    start(layer: Layer, standing: Standing, units: number, sought = false) {
      if (playing) return;
      const legs = (sought && TO_THE_SECRET[layer]) || TOURS[layer];
      const clocks = { ...standing, calls: 0, near: 0, veil: 0 };
      playing = { layer, legs, leg: 0, seconds: 0, before: 0, clocks, leaving: false, from: units };
    },
    leave,
    /** Goes back, or on, to where the app has this time, and plays from there. */
    again(app: number) {
      if (!playing || playing.leaving) return;
      const { legs } = playing;
      const leg = legs.findIndex(({ app: span }) => span && span[0] <= app && app < span[1]);
      if (leg < 0) return;
      const [from, to] = legs[leg].app ?? still(app);
      Object.assign(playing, {
        leg,
        seconds: (legs[leg].seconds * (app - from)) / (to - from),
        before: lengthOf(legs.slice(0, leg))
      });
    },
    /** Runs on by a frame; returns the times to draw, or null when nothing plays. */
    step(dt: number, standing: Standing, units: number): Clocks | null {
      if (!playing) return null;
      if (!playing.leaving && playing.before + playing.seconds < RESTS) playing.from = units;
      else if (Math.abs(units - playing.from) > MOVED_ON) leave();
      playing.seconds += dt;
      while (playing.leg < playing.legs.length && playing.seconds >= playing.legs[playing.leg].seconds) {
        const { seconds } = playing.legs[playing.leg];
        playing.seconds -= seconds;
        playing.before += seconds;
        playing.leg++;
      }
      if (playing.leg >= playing.legs.length) {
        playing = null;
        return null;
      }
      const { legs, leg, seconds, clocks } = playing;
      const own = legs[leg];
      const here: Clocks = { ...standing, calls: 0, near: 0, veil: 0 };
      const share = clamp(Number.isFinite(own.seconds) ? seconds / own.seconds : 0);
      const eased = own.even ? share : smoothstep(easeInOutCubic(share) * 0.5 + share * 0.5);
      const run = (part: keyof Clocks, otherwise: number) => {
        const [from, to] = (own[part] ?? still(otherwise)).map((time) => (Number.isNaN(time) ? here[part] : time));
        return lerp(from, to, eased);
      };
      playing.clocks = {
        stack: run('stack', clocks.stack),
        app: run('app', clocks.app),
        calls: run('calls', 0),
        near: run('near', clocks.near),
        veil: run('veil', clocks.veil)
      };
      return playing.clocks;
    }
  };
}
