import { schema } from '@/data/cinematic/home-schema';
import { lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';

import { moduleHasApi, modules, routePins } from './backend-geometry';
import { WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';

/**
 * What goes through the build's stack. A request comes in by a route, calls the module under it, which reads its
 * tables, and the answer goes back up the same way. Everything follows from how many seconds have passed.
 */

/** Every route, over its module: `i` is the module's place in the list, and `k` the route's in the module. */
export const pins = modules.flatMap(({ routes, centerX, centerY }, i) =>
  routePins(routes).map(({ x, y }, k) => ({ i, k, x: centerX + x, y: centerY + y }))
);
/** The first route of each module among them. */
const firstPin = modules.map((_, i) => pins.findIndex((pin) => pin.i === i));
const GATEWAY = modules.findIndex(({ name }) => name === 'realtime');

type Span = readonly [from: number, to: number];
/** When a request is on each part of its way, in seconds: down to its route, to the module, to the tables, and up again. */
interface Way {
  readonly fall: Span;
  readonly toKey: Span;
  readonly toData: Span;
  readonly back: Span;
  readonly up: Span;
  readonly away: Span;
}
const BRISK: Way = {
  fall: [0, 0.3],
  toKey: [0.33, 0.5],
  toData: [0.55, 0.7],
  back: [0.8, 0.93],
  up: [0.97, 1.12],
  away: [1.14, 1.4]
};
const slowed = (way: Way, by: number): Way => {
  const slow = ([from, to]: Span): Span => [from * by, to * by];
  return {
    fall: slow(way.fall),
    toKey: slow(way.toKey),
    toData: slow(way.toData),
    back: slow(way.back),
    up: slow(way.up),
    away: slow(way.away)
  };
};
/** One that is followed with the eyes. */
const CALM = slowed(BRISK, 1.75);

/** The gaps a request goes through, from the highest: over the routes, over the modules, over the tables. */
export type Gap = 0 | 1 | 2;
export interface Rod {
  readonly x: number;
  readonly y: number;
  readonly gap: Gap;
  /** How far down the gap it is, 0 to 1, whether it goes down, and which module it is for. */
  readonly share: number;
  readonly down: boolean;
  readonly i: number;
}

/** A route gives way under a request, and lets the answer out with a jump. */
const bump = (seconds: number, long: number) =>
  seconds > 0 && seconds < long ? Math.sin((Math.PI * seconds) / long) : 0;
const SINKS = 0.55;
const JUMPS = 1.5;

export function createTraffic() {
  const state = {
    /** For each route: how far it stands up, less than 0 pressed in, and how light it is. */
    rise: new Float32Array(pins.length),
    glow: new Float32Array(pins.length),
    /** For each module, its board of routes and its key, and for each table: how much it has to do with a request now. */
    panels: new Float32Array(modules.length),
    keys: new Float32Array(modules.length),
    tables: new Float32Array(schema.nodes.length),
    rods: [] as Rod[]
  };
  const most = (list: Float32Array, i: number, value: number) => {
    if (value > list[i]) list[i] = value;
  };
  const rod = (i: number, x: number, y: number, gap: Gap, down: boolean, seconds: number, [from, to]: Span) => {
    if (seconds <= from || seconds >= to) return;
    const gone = (seconds - from) / (to - from);
    // It falls onto the board; from there on it is as quick as it is.
    const share = gap === 0 && down ? gone ** 1.7 : gone;
    state.rods.push({ x, y, gap, share: down ? share : 1 - share, down, i });
  };
  /** Light from when it is touched, and dark a moment after. */
  const during = (seconds: number, from: number, to: number) =>
    segmentProgress(seconds, from - 0.03, from + 0.03) * (1 - smoothstep(segmentProgress(seconds, to, to + 0.35)));

  return {
    ...state,
    /** Nothing goes on. */
    clear() {
      state.rise.fill(0);
      state.glow.fill(0);
      state.panels.fill(0);
      state.keys.fill(0);
      state.tables.fill(0);
      state.rods.length = 0;
    },
    /** A request by route `pin`, so many seconds after it set off, which reads the module's `table`th table. */
    request(pin: number, table: number, seconds: number, calm = false) {
      const way = calm ? CALM : BRISK;
      if (seconds <= 0 || seconds > way.away[1] + 0.4) return;
      const { i, x, y } = pins[pin];
      const { tables } = modules[i];
      rod(i, x, y, 0, true, seconds, way.fall);
      rod(i, x, y, 1, true, seconds, way.toKey);
      if (tables.length) {
        rod(i, x, y, 2, true, seconds, way.toData);
        rod(i, x, y, 2, false, seconds, way.back);
        const read = during(seconds, way.toData[1], way.back[0]);
        if (calm) for (const own of tables) most(state.tables, own, read);
        else most(state.tables, tables[table % tables.length], read);
      }
      rod(i, x, y, 1, false, seconds, way.up);
      rod(i, x, y, 0, false, seconds, way.away);
      state.rise[pin] +=
        JUMPS * bump(seconds - way.up[1], 0.42) - SINKS * during(seconds, way.fall[1], way.fall[1] + 0.12);
      const busy = during(seconds, way.fall[1], way.away[0]);
      most(state.glow, pin, busy);
      most(state.panels, i, busy);
      most(state.keys, i, during(seconds, way.toKey[1], way.up[0]));
    },
    /** All the routes wake, from one corner of their board to the other. Returns how many have. */
    wake(seconds: number) {
      let awake = 0;
      pins.forEach(({ i, x, y }, pin) => {
        const after = seconds - WAKES * (x / WINDOW_WIDTH + 0.55 * (1 - y / WINDOW_HEIGHT));
        if (after <= 0) return;
        awake++;
        state.rise[pin] += JUMPS * bump(after, 0.5);
        most(state.glow, pin, 1 - smoothstep(segmentProgress(after, 0.25, 0.9)));
        most(state.panels, i, 0.8 * bump(after, 0.9));
      });
      return awake;
    },
    /** The gateway tells everyone at once. */
    push(seconds: number) {
      if (seconds <= 0 || seconds > 1.2) return;
      const { centerX, centerY } = modules[GATEWAY];
      for (let k = 0; k < PUSHES; k++) {
        const [across, down] = [k % 5, Math.floor(k / 5)];
        const [x, y] = [centerX + (across - 2) * 24, centerY + (down - 0.5) * 26];
        const late = 0.05 * (Math.abs(across - 2) + down);
        rod(GATEWAY, x, y, 0, false, seconds - late, [0.1, 0.62]);
      }
      most(state.panels, GATEWAY, during(seconds, 0.05, 0.4));
      most(state.keys, GATEWAY, during(seconds, 0, 0.4));
    }
  };
}
export type Traffic = ReturnType<typeof createTraffic>;

/** The wave takes this long to go over the board, more or less. */
const WAKES = 1.15;
const PUSHES = 10;

/** What the routes' board plays when it is pressed: they wake, one request is followed, then more and more come at once,
 * and at last the gateway pushes. In seconds. */
const PLAYS = { followed: 2, crowd: [4.6, 9], pushes: [8.7, 9.35, 10] } as const;
export const TRAFFIC_SECONDS = 11.2;
/** So many requests in all, in the crowd. */
const CROWD = 130;
/** The one that is followed. */
const FOLLOWED = 'group-proposals';

const chance = (i: number, salt: number) => {
  const value = Math.sin((i + 1) * salt) * 43758.5453;
  return value - Math.floor(value);
};
const followed = modules.findIndex(({ name }) => name === FOLLOWED);
const crowd = Array.from({ length: CROWD }, (_, i) => ({
  // Few at first, and then many.
  at: lerp(...PLAYS.crowd, ((i + 0.6 * chance(i, 12.9898)) / CROWD) ** 0.62),
  pin: Math.floor(chance(i, 78.233) * pins.length),
  table: Math.floor(chance(i, 37.719) * 40)
}));

/** Plays it. Returns which module a word is said about, and how many routes have been counted. */
export function playTraffic(traffic: Traffic, seconds: number) {
  const counted = traffic.wake(seconds - 0.2);
  traffic.request(firstPin[followed] + 1, 0, seconds - PLAYS.followed, true);
  for (const { at, pin, table } of crowd) traffic.request(pin, table, seconds - at);
  for (const at of PLAYS.pushes) traffic.push(seconds - at);
  const follows = seconds > PLAYS.followed + 0.2 && seconds < PLAYS.followed + 2.6;
  const tells = seconds > PLAYS.pushes[0] && seconds < PLAYS.pushes[2] + 0.7;
  return { counted, about: follows ? modules[followed] : tells ? modules[GATEWAY] : null };
}

/** Requests to one module, again and again, by one of its routes after the other. */
const EVERY = 0.55;
export function requestsTo(traffic: Traffic, module: (typeof modules)[number], seconds: number) {
  const i = modules.indexOf(module);
  if (!moduleHasApi(module) || !module.routes) return;
  const last = Math.floor(seconds / EVERY);
  for (let k = Math.max(0, last - 3); k <= last; k++)
    traffic.request(firstPin[i] + ((k * 5) % module.routes), k, seconds - k * EVERY);
}
/** One request of the interface's own, to a route of the module. */
export const requestOf = (traffic: Traffic, module: (typeof modules)[number], k: number, seconds: number) =>
  traffic.request(firstPin[modules.indexOf(module)] + (k % Math.max(1, module.routes)), k, seconds, true);
/** Many requests at once to one module, by all of its routes. */
const RUSH = { count: 16, seconds: 0.7 } as const;
export function crowdOn(traffic: Traffic, module: (typeof modules)[number], seconds: number) {
  const i = modules.indexOf(module);
  if (i === GATEWAY) for (const late of [0, 0.35, 0.7]) traffic.push(seconds - late);
  else calledBy(traffic, i, seconds);
}
function calledBy(traffic: Traffic, i: number, seconds: number) {
  const { routes } = modules[i];
  for (let k = 0; k < RUSH.count; k++)
    traffic.request(firstPin[i] + ((k * 7) % routes), k, seconds - (RUSH.seconds * k) / RUSH.count);
}
