import type { Pile } from '@/components/space/pile';
import { interfaceCalls } from '@/data/cinematic/home-process';
import { schema } from '@/data/cinematic/home-schema';
import { dampingFactor, easeInOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { intoGrown } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { FrameTiming, HomeFrame } from '@/lib/cinematic/types';

import {
  findStackHit,
  moduleByName,
  type ModuleFocus,
  moduleHasApi,
  modules,
  type ProjectStack,
  type StackModule,
  tableUsers
} from './backend-geometry';
import { RISE, type StackMoment } from './stack-camera';
import { KEY_TONES } from './stack-scene';
import { createTraffic, crowdOn, playTraffic, requestOf, requestsTo } from './traffic';

/** What of the build's stack is asked for, by the tour of the calls (tours.ts), the pointer or the interface, and what
 * lights up for it. */

/** Once the interface is there it calls the routes under it, one call after the other: one in so many seconds. */
const CALL_SECONDS = 3.2;
/** Its first call leaves as it lands. */
const PLUGS = [K.uiDrop[0] + 0.16, K.uiDrop[1]] as const;
/** When the module that is pointed at has its routes lit, its key lifted and its tables read, as shares of this time. */
const POINTED = { routes: [0.02, 0.16], tables: [0.46, 0.76] } as const;
const ARRIVED = 0.24;
const PATH_MS = 1100;
const PATH_WHOLE = 0.86;
/** A key that a request calls comes up this much of the way that one that is pointed at does. */
const CALLED = 0.4;

/** Moves values on by a frame, and knows whether any of them is still on its way. */
export function settling({ dt, reducedMotion }: FrameTiming) {
  let moving = false;
  return {
    settle(value: number, to: number, slack: number, rate = 11) {
      const next = reducedMotion || Math.abs(to - value) < slack ? to : lerp(value, to, dampingFactor(dt, rate));
      if (next !== to) moving = true;
      return next;
    },
    moving: () => moving
  };
}

interface FocusView extends StackMoment {
  readonly project: ProjectStack;
  /** The table of the map that the pointer is on, or -1. */
  readonly mapped: number;
  /** The pointer is on the name of a board, which takes it from what lies behind. */
  readonly onName: boolean;
  /** For how many seconds the tour of the requests has played, 0 while it does not, and how near to them the camera is. */
  readonly calls: number;
  readonly near: number;
  readonly settle: ReturnType<typeof settling>['settle'];
}

export function createStackFocus() {
  const state = {
    pointerX: NaN,
    pointerY: NaN,
    engaged: false,
    path: { module: '', since: 0 },
    /** For each module, how light its key is, how far it is lifted, and how lit its routes; and how lit each table. */
    tones: modules.map((): number => KEY_TONES.rest),
    lifts: modules.map(() => 0),
    routes: modules.map(() => 0),
    lit: schema.nodes.map(() => 0),
    /** Since when the interface has been calling, and since when a module has been pointed at, by the pile's clock, and
     * what that clock said in the last frame. */
    calls: NaN,
    asks: 0,
    clock: NaN
  };
  const traffic = createTraffic();
  /** The module the pointer is on while the requests play, and the crowd that a press on it calls. */
  let on: StackModule | null = null;
  let crowd: { readonly module: StackModule; readonly since: number } | null = null;
  let time = 0;
  return {
    tones: state.tones as readonly number[],
    lifts: state.lifts as readonly number[],
    routes: state.routes as readonly number[],
    lit: state.lit as readonly number[],
    traffic,
    /** Whether the pointer is on a module that a press calls. */
    calls: () => on !== null,
    /** Pressed, the module under the pointer is called by many at once. Returns whether there is one. */
    press() {
      if (on) crowd = { module: on, since: time };
      return !!on;
    },
    step({ t, now, pointer, reducedMotion, geometry }: HomeFrame, pile: Pile, view: FocusView) {
      const {
        tilted,
        matching,
        zoom,
        uiDrop,
        moduleDepth,
        apiDepth,
        apiProgress,
        apiReveal,
        standing,
        project,
        settle
      } = view;
      const matchingHighlight =
        segmentProgress(t, ...K.hlMatch) *
        (1 - segmentProgress(zoom, 0, 0.4)) *
        (1 - segmentProgress(uiDrop, 0, 0.3)) *
        Number(view.near === 0);
      let focus: ModuleFocus | null = null;
      traffic.clear();
      const plays = view.near > 0;
      const told = view.calls > 0 ? playTraffic(traffic, view.calls) : null;
      // A pointer moved over the stack takes over from the tour; one that rests where it was does not.
      const interactive = tilted > 0.9 && matching < 0.05 && pointer.on;
      const moved =
        !Number.isNaN(state.pointerX) && (pointer.stage.x !== state.pointerX || pointer.stage.y !== state.pointerY);
      state.pointerX = pointer.stage.x;
      state.pointerY = pointer.stage.y;
      state.engaged = interactive && (state.engaged || moved);
      const hit =
        interactive && (!plays || state.engaged) && !view.onName
          ? findStackHit(
              project,
              intoGrown(pointer.stage, geometry.grow),
              moduleDepth + RISE * standing,
              apiDepth,
              apiProgress > 0.5 ? apiReveal : 0
            )
          : null;
      if (hit?.kind === 'api' || hit?.kind === 'module') {
        // The path runs from where the pointer came upon the module; its routes and its key are one path.
        if (state.path.module !== hit.module.name) {
          state.path = { module: hit.module.name, since: now };
          state.asks = pile.time;
        }
        const run = reducedMotion ? 1 : segmentProgress(now - state.path.since, 0, PATH_MS);
        focus = { module: hit.module, progress: PATH_WHOLE * run, api: hit.kind === 'api' };
        if (!plays && !reducedMotion) requestsTo(traffic, hit.module, pile.time - state.asks);
      } else state.path.module = '';
      time = pile.time;
      on = plays && focus && moduleHasApi(focus.module) ? focus.module : null;
      if (crowd && plays) crowdOn(traffic, crowd.module, time - crowd.since);
      else crowd = null;
      // Once the interface has landed it calls what is under it by itself.
      const plugged = t >= PLUGS[1] && t < K.above[1] && !focus && !hit && !plays && !reducedMotion;
      if (!plugged) state.calls = NaN;
      else if (Number.isNaN(state.calls)) state.calls = pile.time;
      if (plugged) {
        const calls = (pile.time - state.calls) / CALL_SECONDS;
        const k = Math.floor(calls);
        const name = interfaceCalls[k % interfaceCalls.length];
        requestOf(traffic, moduleByName[name], k, (calls - k) * CALL_SECONDS);
      }
      const u = focus?.progress ?? 0;

      // The key that is asked for is lifted off its board and stays white; the others go dark and step back.
      const users = hit?.kind === 'table' ? tableUsers[hit.index] : [];
      const arrived = u > ARRIVED;
      const called = plays || plugged;
      const attended = arrived || users.length > 0 || matchingHighlight > 0 || zoom > 0 || called;
      modules.forEach((module, i) => {
        const isMatching = module === moduleByName.matching;
        const on =
          (arrived && focus?.module === module) || users.includes(module.name) || (isMatching && matchingHighlight > 0);
        // The matching is not called from outside: four modules use it.
        const uses = matchingHighlight > 0 && (schema.usedBy as readonly string[]).includes(module.name);
        const busy = called ? traffic.keys[i] : 0;
        const tone = on || uses || !attended ? 1 : busy;
        state.tones[i] = settle(state.tones[i], lerp(KEY_TONES.quiet, KEY_TONES.rest, tone), 0.004);
        const lift = on ? 1 : Math.max(uses ? 0.42 : 0, CALLED * busy);
        state.lifts[i] = settle(state.lifts[i], zoom > 0 ? 0 : lift, 0.004);
        const asked = focus?.module === module ? easeInOutCubic(segmentProgress(u, ...POINTED.routes)) : 0;
        state.routes[i] = settle(state.routes[i], asked, 0.004, 16);
      });
      // Its tables light up from the one the request lands by outward.
      const pointed = hit?.kind === 'table' ? hit.index : view.mapped;
      const wave = focus ? segmentProgress(u, ...POINTED.tables) : 0;
      const asked = focus?.module.tables ?? [];
      state.lit.forEach((value, i) => {
        const rank = wave > 0 ? asked.indexOf(i) : -1;
        const on =
          i === pointed || traffic.tables[i] > 0.4 || (rank >= 0 && wave * 1.4 - (0.4 * rank) / asked.length > 0.5);
        if (value > 0 || on) state.lit[i] = settle(value, on ? 1 : 0, 0.004, 13);
      });
      // Requests go by the pile's clock, which stops some time after the visitor has. Only what is lit for the pointer
      // comes to its end by the real one.
      const running = (pile.time !== state.clock && (plays || plugged || !!focus)) || (!!focus && u < PATH_WHOLE);
      state.clock = pile.time;

      return { focus, hit, pointed, told, running };
    }
  };
}
