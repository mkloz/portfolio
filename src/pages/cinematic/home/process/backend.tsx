import './backend.css';

import type { ReactNode, RefObject } from 'react';
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import type { GlassBox, Hint } from '@/components/motion/cursor';
import { LIGHT, type Pile } from '@/components/space/pile';
import { interfaceConnections } from '@/data/cinematic/home-process';
import { projectRows } from '@/data/cinematic/home-reel';
import { schema } from '@/data/cinematic/home-schema';
import { clamp, dampingFactor, easeInOutCubic, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { clientToStage, intoGrown, STAGE_WIDTH } from '@/lib/cinematic/stage';
import { HOME_OUTER_FOCUS, HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';
import { learnHint } from '@/lib/hints';

import { all, content, opacity, required, style } from '../frame-dom';
import { hangKeys, hangPairs } from '../space/around';
import {
  findStackHit,
  inBlock,
  makeStackProjection,
  moduleByName,
  type ModuleFocus,
  modules,
  quadCorners,
  type StackCamera,
  stackMatrix,
  stackView,
  tableRects,
  tableUsers,
  TILE_HEIGHT,
  TILE_WIDTH,
  underBoard
} from './backend-geometry';
import { apiInfo, moduleInfo, tableInfo } from './backend-tags';
import {
  MATCH_HEADING_X,
  MATCH_HEADING_Y,
  MATCH_ZOOM_END,
  READ_LOWER,
  READ_SCALE,
  WINDOW_CX,
  WINDOW_CY,
  WINDOW_HEIGHT,
  WINDOW_WIDTH,
  zoomedNodeRect
} from './geometry';
import { PartName } from './part-name';
import { nameLetters, riseName } from './rise-name';
import { Schema, type SchemaHandle } from './schema';
import { KEY, KEY_TONES, layStack, LIFTS, PAPER, type Request } from './stack-scene';
import { createStackTurn } from './stack-turn';
import { inWindow, stageSheet } from './stage-box';

const MODULE_DEPTH = 280;
const API_DEPTH = 650;
const INTERFACE_DEPTH = 960;
/** The routes' board goes up this much out of the camera's way. */
const API_OPENS = 420;
/** It comes down from this far above its place, out of sight. */
const INTERFACE_ENTRY_DEPTH = 1150;
/** From a sheet's corner to its name, which stands left of it in the stack, and above it where the sheet is seen from
 * the front. */
const BESIDE = [-40, -26] as const;
const ABOVE = -58;
/** The top left corner of the tables on the schema's sheet, while they are read and on the map: their name stands over
 * it. */
const READ_CORNER = [
  WINDOW_CX + (schema.tables[0].x - WINDOW_CX) * READ_SCALE,
  WINDOW_CY + (schema.tables[0].y - WINDOW_CY) * READ_SCALE + READ_LOWER
] as const;
const MAP_CORNER = [24, 34] as const;
/** How large the tilted stack is drawn: three sheets fill the stage, and it draws back to fit the fourth. */
const STACK_SCALE = 0.55;
const STACK_SCALE_FULL = 0.46;
/** Where the tilted stack stands: right of the middle, to leave its labels room, and lower as it gets taller. */
const STACK_X = 84;
const STACK_Y = 98;
const STACK_Y_FULL = 148;
/** On its way up over it the camera sees the far corner rise, so meanwhile the stack makes room this much lower. */
const STACK_Y_RISING = 46;
/** How far the stack gives to the pointer, in degrees: a little while the schema is read, more once it stands. */
const PITCH_GIVES = [2.2, 4.4] as const;
const YAW_GIVES = [3, 6.4] as const;
/** How far over the tilted stack is looked at, in degrees from straight above. */
const PITCH = 56;
/** What the pointer is told on the stack, until it has been turned. */
const TURN_HINT: Hint = { key: 'stack', words: 'Turn it' };
/** Left alone it still sways, by this many degrees, once in so many seconds. */
const SWAYS = [0.7, 1.1] as const;
const SWAY_SECONDS = [11, 15] as const;
/** How far a key stands up from its board for the pointer to find it. */
const RISE = 21;
/** Once the interface is there it calls the routes under it, one call after the other: this long each. */
const CALL_MS = 3200;
/** Its first call leaves as it lands. */
const PLUGS = [K.uiDrop[0] + 0.16, K.uiDrop[1]] as const;
/** The parts of a request, as shares of its time: its routes, the ways to the module and to the data, and its tables.
 * From the interface it first has the way to the routes. */
const PARTS = { routes: [0.02, 0.16], toKey: [0.12, 0.3], toData: [0.34, 0.48], tables: [0.46, 0.76] } as const;
const CALL_PARTS = {
  plug: [0, 0.14],
  routes: [0.12, 0.26],
  toKey: [0.2, 0.34],
  toData: [0.38, 0.5],
  tables: [0.48, 0.72]
} as const;
const ARRIVED = 0.24;
/** A request that the pointer asked for takes this long, and then stays. */
const PATH_MS = 1100;
const PATH_WHOLE = 0.86;
const FOCUS_MODULES = ['friendships', 'explore', 'group-proposals'] as const;
/** The name of the key that the camera goes in on grows this much, and no more. */
const NAME_GROWS = 1.9;
/** Where a key's name is printed on it, as in key-names.ts. */
/** The room round a small table for its glass, and how round that is. */
const TABLE_ROOM = 4;
const TABLE_CORNER = 6;
const TILE_PADDING_X = 13;
const TILE_PADDING_Y = 11;
/** Where a table lies on its board. */
const tableAt = (index: number) => {
  const [x, y, width, height] = zoomedNodeRect(index);
  return [x + width / 2, y + height / 2] as const;
};
const layers = [
  ['Data', '127 tables'],
  ['Modules', '28 + core'],
  ['API', '287 routes'],
  ['Interface', 'phone and desktop']
] as const;

function getDom(stack: HTMLDivElement, labels: HTMLDivElement, data: HTMLDivElement) {
  return {
    stack,
    data,
    labels,
    matchName: required<HTMLDivElement>(labels, '.proc-mname'),
    liveLetters: nameLetters(required(labels, '.proc-live-name')),
    since: required<HTMLElement>(labels, '.proc-live-name small'),
    matchLetters: nameLetters(required(labels, '.proc-mtitle')),
    tag: required<HTMLDivElement>(labels, '.proc-tag'),
    tagName: required<HTMLElement>(labels, '.proc-tag b'),
    tagFact: required<HTMLElement>(labels, '.proc-tag span'),
    labelsText: all<HTMLDivElement>(labels, '.lay'),
    letters: all<HTMLElement>(labels, '.lay').map(nameLetters),
    facts: all<HTMLElement>(labels, '.lay small')
  };
}

export interface StackPaint {
  readonly tilted: number;
  readonly flattened: number;
  readonly matching: number;
  readonly interfaceDepth: number;
  readonly interfaceOpacity: number;
  readonly active: boolean;
}

export interface BackendHandle {
  /** Paints the build's names and puts its boards and what lies on them into the space. */
  paint(frame: HomeFrame, pile: Pile): StackPaint | undefined;
  /** The key, the routes or the table under the pointer, as it lies in the standing stack. */
  outline(): GlassBox | null;
  /** What the pointer, on the standing stack, is told about it. */
  hint(x: number, y: number): Hint | null;
}

export const Backend = forwardRef<
  BackendHandle,
  { children: ReactNode; matching: ReactNode; sceneRef: RefObject<HTMLDivElement | null>; invalidate: () => void }
>(function Backend({ children, matching, sceneRef, invalidate }, ref) {
  const schemaPlane = useRef<SchemaHandle>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof getDom> | null>(null);
  const state = useRef({
    labelHover: -1,
    weights: layers.map(() => 1),
    pointerX: NaN,
    pointerY: NaN,
    engaged: false,
    path: { module: '', since: 0 },
    /** Whether it can be taken and turned now, and whether a point of the window is on it. */
    stands: false,
    block: null as ((x: number, y: number) => boolean) | null,
    turn: createStackTurn(),
    /** The part of the stack under the pointer, as the last frame drew it. */
    outline: null as GlassBox | null,
    /** For each module, how light its key is, how far it is lifted, and how lit its routes; and how lit each table. */
    tones: modules.map((): number => KEY_TONES.rest),
    lifts: modules.map(() => 0),
    routes: modules.map(() => 0),
    lit: schema.nodes.map(() => 0),
    /** Since when the interface has been calling. */
    calls: NaN
  });

  useLayoutEffect(() => {
    const data = schemaPlane.current?.element();
    const stack = stackRef.current;
    const labels = labelsRef.current;
    if (data && stack && labels) dom.current = getDom(stack, labels, data);
    return () => {
      dom.current = null;
    };
  }, []);

  useEffect(
    () =>
      onGrab<Point>({
        take({ target }) {
          const { stands, turn } = state.current;
          if (!stands || !(target instanceof Element) || !target.closest('.cin-home-pin')) return null;
          return target.closest('a,button') ? null : turn.at();
        },
        move(from, by) {
          state.current.turn.draw(from, by);
          learnHint(TURN_HINT.key);
          invalidate();
        },
        drop(_, __, speed) {
          state.current.turn.letGo(speed);
          invalidate();
        }
      }),
    [invalidate]
  );

  useImperativeHandle(
    ref,
    () => ({
      outline: () => state.current.outline,
      hint(x, y) {
        const { stands, block } = state.current;
        return stands && block?.(x, y) ? TURN_HINT : null;
      },
      paint(frame, pile) {
        const view = dom.current;
        if (!view) return;
        const { t, T, now, dt, pointer, reducedMotion, geometry } = frame;
        const current = state.current;
        const flattened = easeSegment(t, K.flat);
        // First the camera rises until it looks straight down on the sheets, and then they close up into one.
        const stands = easeSegment(t, K.tilt) * (1 - flattened);
        const tilted = easeSegment(t, K.tilt) * (1 - easeSegment(t, K.above));
        const uiDrop = easeSegment(t, K.uiDrop);
        const moduleProgress = easeSegment(t, K.mods);
        const apiProgress = easeSegment(t, K.api);
        const matching = Math.min(easeSegment(t, K.matchIn), 1 - easeSegment(t, K.matchOut));
        // The camera lands on the matching card in the first part of the zoom and holds while the panel fades in.
        const zoom = segmentProgress(matching, 0, MATCH_ZOOM_END);
        const matchingModule = moduleByName.matching;
        const moduleDepth = lerp(0, MODULE_DEPTH, moduleProgress) * (1 - flattened);
        const apiDepth =
          lerp(moduleDepth, API_DEPTH * (1 - flattened), apiProgress) + API_OPENS * segmentProgress(zoom, 0, 0.4);
        const interfaceDepth =
          lerp(INTERFACE_DEPTH + INTERFACE_ENTRY_DEPTH, INTERFACE_DEPTH, uiDrop) * (1 - flattened) + 0.5;
        const scale = lerp(1, lerp(STACK_SCALE, STACK_SCALE_FULL, uiDrop), stands);
        const parallax = reducedMotion
          ? 0
          : segmentProgress(t, 0.95, 1.1) * (1 - segmentProgress(t, 8, 8.12)) * (1 - zoom);
        // Turned by hand, it swings back to its place, and is let go when the film goes on.
        const stood = current.stands;
        current.stands = tilted === 1 && zoom === 0 && !reducedMotion;
        if (stood && !current.stands) current.turn.letGo();
        const swinging = current.turn.step(dt, reducedMotion);
        const turned = current.turn.at();
        const sways = (i: 0 | 1) => Math.sin((pile.time / SWAY_SECONDS[i]) * 2 * Math.PI);
        const camera: StackCamera = {
          x: STACK_X * tilted * (1 - zoom),
          y:
            lerp(0, lerp(STACK_Y, STACK_Y_FULL, uiDrop), tilted) * (1 - zoom) +
            STACK_Y_RISING * Math.sin(Math.PI * easeSegment(t, K.above)),
          scale: Math.exp(lerp(Math.log(scale), Math.log(WINDOW_WIDTH / TILE_WIDTH), zoom)),
          pitch:
            (PITCH + turned.y + SWAYS[0] * sways(0)) * tilted * (1 - zoom) -
            pointer.smoothed.y * lerp(...PITCH_GIVES, tilted) * parallax,
          yaw: (pointer.smoothed.x * lerp(...YAW_GIVES, tilted) + SWAYS[1] * sways(1) * tilted) * parallax,
          roll: (turned.x - 34) * tilted * (1 - zoom),
          targetX: lerp(WINDOW_CX, matchingModule.centerX, zoom),
          targetY: lerp(WINDOW_CY, matchingModule.centerY, zoom),
          targetZ: moduleDepth * zoom
        };
        const matrix = stackMatrix(camera);
        const project = makeStackProjection(matrix);
        style(
          view.stack,
          'transform',
          [
            'translate(' + camera.x.toFixed(2) + 'px,' + camera.y.toFixed(2) + 'px)',
            'scale(' + camera.scale.toFixed(4) + ')',
            'rotateX(' + camera.pitch.toFixed(2) + 'deg)',
            'rotateY(' + camera.yaw.toFixed(2) + 'deg)',
            'rotateZ(' + camera.roll.toFixed(2) + 'deg)',
            'translate3d(' +
              (WINDOW_CX - camera.targetX).toFixed(2) +
              'px,' +
              (WINDOW_CY - camera.targetY).toFixed(2) +
              'px,' +
              (-camera.targetZ).toFixed(2) +
              'px)'
          ].join(' ')
        );

        const remain = 1 - segmentProgress(t, K.flat[0] + 0.06, K.flat[1] - 0.02);
        // As the camera goes in on the matching, what lies over it is gone first, and the modules round it last.
        const overMatching = 1 - segmentProgress(zoom, 0.06, 0.4);
        const aroundMatching = 1 - segmentProgress(zoom, 0.42, 0.9);
        const weights = current.weights;
        let damping = false;
        const settle = (value: number, to: number, slack: number, rate = 11) => {
          const next = reducedMotion || Math.abs(to - value) < slack ? to : lerp(value, to, dampingFactor(dt, rate));
          if (next !== to) damping = true;
          return next;
        };
        weights.forEach((weight, i) => {
          weights[i] = settle(weight, current.labelHover < 0 || current.labelHover === i ? 1 : 0.14, 0.004, 14);
        });
        const thickness = segmentProgress(tilted, 0.15, 0.8);
        const dataProgress = easeSegment(t, K.dataIn);
        // The page draws the tables that are read. Under them lie the same ones as the space draws them, which take over
        // as the board begins to turn.
        const read = 1 - segmentProgress(t, K.tilt[0], K.tilt[0] + 0.05);
        opacity(view.data, dataProgress * read);
        // They answer the pointer only while they lie flat. The class reaches just the tables; switching the plane's own
        // pointer-events, which all its elements inherit, restyled every one of them.
        const live = stands <= 0.05 && dataProgress * read > 0.01;
        if (view.data.classList.contains('is-live') !== live) view.data.classList.toggle('is-live', live);
        const reaching = schemaPlane.current?.paint(frame, stands > 0.05) ?? false;

        const depths = [0, moduleDepth, apiDepth, interfaceDepth];
        const visibility = [
          dataProgress * remain * aroundMatching,
          moduleProgress * remain * aroundMatching,
          apiProgress * remain * overMatching,
          segmentProgress(uiDrop, 0, 0.12) * remain
        ];
        const standing = thickness * (1 - segmentProgress(zoom, 0, 0.5));
        const matchingHighlight =
          segmentProgress(t, ...K.hlMatch) *
          (1 - segmentProgress(zoom, 0, 0.4)) *
          (1 - segmentProgress(uiDrop, 0, 0.3));
        opacity(view.matchName, zoom > 0 ? 1 - segmentProgress(zoom, 0.72, 0.9) : 0);
        if (zoom > 0) {
          const left = matchingModule.centerX - TILE_WIDTH / 2;
          const top = matchingModule.centerY - TILE_HEIGHT / 2;
          const face = moduleDepth + RISE * standing;
          const [cx, cy] = project(left, top, face);
          const [rx, ry] = project(left + TILE_WIDTH, top, face);
          const [bx, by] = project(left, top + TILE_HEIGHT, face);
          const across = [(rx - cx) / TILE_WIDTH, (ry - cy) / TILE_WIDTH];
          const down = [(bx - cx) / TILE_HEIGHT, (by - cy) / TILE_HEIGHT];
          const spread = Math.hypot(across[0], across[1]);
          // It grows with its key until it is as large as a title.
          const size = Math.min(1, NAME_GROWS / spread);
          const offsetX = lerp(TILE_PADDING_X, MATCH_HEADING_X / spread, zoom);
          const offsetY = lerp(TILE_PADDING_Y, MATCH_HEADING_Y / spread, zoom);
          style(
            view.matchName,
            'transform',
            'matrix(' +
              [
                across[0] * size,
                across[1] * size,
                down[0] * size,
                down[1] * size,
                cx + across[0] * offsetX + down[0] * offsetY,
                cy + across[1] * offsetX + down[1] * offsetY
              ]
                .map((value) => value.toFixed(4))
                .join(',') +
              ')'
          );
        }
        const apiReveal = easeSegment(t, [K.api[0] + 0.05, K.api[1]]);

        let focus: ModuleFocus | null = null;
        if (T >= HOME_OUTER_FOCUS[0] && T < HOME_OUTER_FOCUS[1]) {
          const progress = segmentProgress(T, ...HOME_OUTER_FOCUS) * FOCUS_MODULES.length;
          const index = Math.min(FOCUS_MODULES.length - 1, Math.floor(progress));
          focus = { module: moduleByName[FOCUS_MODULES[index]], progress: progress - index };
        }
        // A pointer moved over the stack takes over from the guided tour; one resting where the scroll left it
        // does not, so a visitor who only scrolls still sees the tour.
        const interactive = tilted > 0.9 && matching < 0.05 && pointer.on;
        const moved =
          !Number.isNaN(current.pointerX) &&
          (pointer.stage.x !== current.pointerX || pointer.stage.y !== current.pointerY);
        current.pointerX = pointer.stage.x;
        current.pointerY = pointer.stage.y;
        current.engaged = interactive && (current.engaged || moved);
        const hit =
          interactive && (!focus || current.engaged) && current.labelHover < 0
            ? findStackHit(
                project,
                intoGrown(pointer.stage, geometry.grow),
                moduleDepth + RISE * standing,
                apiDepth,
                apiProgress > 0.5 ? apiReveal : 0
              )
            : null;
        current.block = (x, y) =>
          inBlock(project, intoGrown(clientToStage(geometry, { x, y }), geometry.grow), apiDepth);
        if (hit?.kind === 'api' || hit?.kind === 'module') {
          // The path runs from where the pointer came upon the module; its routes and its key are one path.
          if (current.path.module !== hit.module.name) current.path = { module: hit.module.name, since: now };
          const run = reducedMotion ? 1 : segmentProgress(now - current.path.since, 0, PATH_MS);
          focus = { module: hit.module, progress: PATH_WHOLE * run, hover: true, api: hit.kind === 'api' };
        } else {
          current.path.module = '';
          if (hit) focus = null;
        }
        // Once the interface has landed it calls what is under it by itself.
        const plugged = t >= PLUGS[1] && t < K.above[1] && !focus && !hit;
        if (!plugged) current.calls = NaN;
        else if (Number.isNaN(current.calls)) current.calls = now;
        let from: readonly [number, number] | undefined;
        if (plugged) {
          const calls = reducedMotion ? 0.8 : (now - current.calls) / CALL_MS;
          const [x, y, name] = interfaceConnections[Math.floor(calls) % interfaceConnections.length];
          from = [x, y];
          focus = { module: moduleByName[name], progress: calls % 1 };
        }
        const u = focus?.progress ?? 0;
        const part = (window: readonly [number, number]) => easeInOutCubic(segmentProgress(u, window[0], window[1]));
        const parts = from ? CALL_PARTS : PARTS;
        const leaves = focus && !focus.hover ? segmentProgress(1 - u, 0, 0.08) : 1;
        const request: Request | null = focus && {
          module: focus.module,
          from,
          plug: from ? part(CALL_PARTS.plug) : 0,
          routes: part(parts.routes),
          toKey: part(parts.toKey),
          toData: part(parts.toData),
          alpha: leaves * standing
        };

        // The key that is asked for is lifted off its board and stays white; the others go dark and step back.
        const users = hit?.kind === 'table' ? tableUsers[hit.index] : [];
        const arrived = !!focus && (focus.hover || (u > ARRIVED && u < 0.96));
        const attended = arrived || users.length > 0 || matchingHighlight > 0 || zoom > 0;
        modules.forEach((module, i) => {
          const isMatching = module === matchingModule;
          const on =
            (arrived && focus?.module === module) ||
            users.includes(module.name) ||
            (isMatching && matchingHighlight > 0);
          // The matching is not called from outside: four modules use it.
          const uses = matchingHighlight > 0 && (schema.usedBy as readonly string[]).includes(module.name);
          current.tones[i] = settle(
            current.tones[i],
            on || uses || !attended ? KEY_TONES.rest : KEY_TONES.quiet,
            0.004
          );
          current.lifts[i] = settle(current.lifts[i], zoom > 0 ? 0 : on ? 1 : uses ? 0.42 : 0, 0.004);
          const asked = focus?.module === module && leaves > 0.5 ? (request?.routes ?? 0) : 0;
          current.routes[i] = settle(current.routes[i], asked, 0.004, 16);
        });
        // Its tables light up from the one the request lands by outward.
        const pointed = hit?.kind === 'table' ? hit.index : (schemaPlane.current?.pointed() ?? -1);
        const wave = focus && leaves > 0.5 ? segmentProgress(u, parts.tables[0], parts.tables[1]) : 0;
        const asked = focus?.module.tables ?? [];
        current.lit.forEach((value, i) => {
          const rank = wave > 0 ? asked.indexOf(i) : -1;
          const on = i === pointed || (rank >= 0 && wave * 1.4 - (0.4 * rank) / asked.length > 0.5);
          if (value > 0 || on) current.lit[i] = settle(value, on ? 1 : 0, 0.004, 13);
        });

        // The pointer's glass lies on what it is on: a key as far up as that has come, a module's routes, a table.
        current.outline = null;
        if (pointed >= 0) {
          // A table is small and turns white, so the glass is round it.
          const [left, top, width, height] = tableRects[pointed];
          const [wide, high] = [width + 2 * TABLE_ROOM, height + 2 * TABLE_ROOM];
          const depth = hit ? PAPER[0] + PAPER[1] * current.lit[pointed] : 0;
          const corners = quadCorners(project, left - TABLE_ROOM, top - TABLE_ROOM, wide, high, depth);
          current.outline = stageSheet(geometry, corners, TABLE_CORNER, TABLE_ROOM);
        } else if (hit?.kind === 'module' || hit?.kind === 'api') {
          const { centerX, centerY } = hit.module;
          const [width, height] = [TILE_WIDTH - KEY.gap, TILE_HEIGHT - KEY.gap];
          const up =
            hit.kind === 'api' ? apiDepth : moduleDepth + RISE + LIFTS * current.lifts[modules.indexOf(hit.module)];
          const corners = quadCorners(project, centerX - width / 2, centerY - height / 2, width, height, up);
          // Up there the board of the routes may be over a part of the key, and it would be over the glass.
          const over = hit.kind === 'module' && apiReveal > 0 && underBoard(project, corners, apiReveal, apiDepth);
          if (!over) current.outline = stageSheet(geometry, corners, KEY.corner);
        }

        const facts =
          focus?.hover && focus.api
            ? apiInfo(focus.module)
            : focus?.hover
              ? moduleInfo(focus.module)
              : hit?.kind === 'table'
                ? tableInfo(hit.index)
                : null;
        opacity(view.tag, facts ? 1 : 0);
        if (facts) {
          const { centerX, centerY } = focus?.module ?? { centerX: 0, centerY: 0 };
          const table = hit?.kind === 'table' ? tableAt(hit.index) : null;
          const lift = focus ? RISE + LIFTS * current.lifts[modules.indexOf(focus.module)] : 0;
          const [x, y] = table
            ? project(...table, 0)
            : project(centerX, centerY - TILE_HEIGHT / 2, focus?.api ? apiDepth : moduleDepth + lift);
          content(view.tagName, facts[0]);
          content(view.tagFact, facts[1]);
          style(
            view.tag,
            'transform',
            `translate(${clamp(x, 130, STAGE_WIDTH - 130).toFixed(1)}px,${(y - 12).toFixed(1)}px) translate(-50%,-100%)`
          );
        }

        hangKeys(
          pile,
          frame,
          segmentProgress(stands, 0.4, 1) * (1 - segmentProgress(zoom, 0, 0.3)) * (1 - segmentProgress(t, ...K.above)),
          segmentProgress(t, K.mods[0], K.above[1]) * 2 - 1
        );
        hangPairs(pile, frame, segmentProgress(zoom, 0.75, 1), segmentProgress(t, K.matchIn[0], K.matchOut[1]) * 2 - 1);
        pile.view = stackView(geometry, matrix);
        pile.light = LIGHT;
        const enteredTone = segmentProgress(zoom, 0.08, 0.5);
        layStack(pile, {
          time: pile.time,
          depths,
          shown: [
            // Gone before the boards over them go dark.
            dataProgress * remain * (1 - segmentProgress(zoom, 0.2, 0.55)) * weights[0],
            moduleProgress * remain * weights[1],
            apiProgress * remain * overMatching * weights[2],
            visibility[3] * weights[3]
          ],
          boards: segmentProgress(stands, 0.05, 0.7),
          standing,
          around: aroundMatching,
          // The keys are set down one after the other.
          there: modules.map((_, i) => segmentProgress(t, K.mods[0] + 0.04 + i * 0.006, K.mods[0] + 0.12 + i * 0.006)),
          tones: current.tones,
          lifts: current.lifts,
          routes: current.routes,
          entered: {
            index: modules.indexOf(matchingModule),
            solid: 1 - segmentProgress(zoom, 0.5, 0.95),
            print: zoom > 0 ? 0 : 1,
            tone: enteredTone
          },
          apiReveal,
          lit: current.lit,
          mapped: segmentProgress(t, ...K.zoom),
          hanging: segmentProgress(t, 0.9, 1.35),
          pointer: pointer.on && !reducedMotion ? inWindow(pointer.smoothed, geometry) : null,
          core: t >= K.zoom[1] - 0.02 ? 1 : 0,
          request
        });
        // The key goes dark as the camera goes in, and its name with it to the other tone.
        if (zoom > 0) style(view.matchName, 'color', enteredTone < 0.5 ? '#000' : '#fff');
        // The names stand at what they name: over the tables, then at the corners of the sheets, and the interface's over
        // the window that its sheet becomes.
        const inStack = 1 - segmentProgress(t, K.above[0] - 0.02, K.above[0] + 0.1);
        const beforeMatching = 1 - segmentProgress(zoom, 0, 0.16);
        const [drawsBack, drawnBack] = K.zoom;
        const named = [
          // While the tables draw back, they pass where their name stands.
          (segmentProgress(t, 1.02, 1.14) * (1 - segmentProgress(t, drawsBack, drawsBack + 0.06)) +
            segmentProgress(t, drawnBack - 0.08, drawnBack + 0.04)) *
            inStack,
          // A sheet rising from the one below says its name once it is clear of the other's.
          moduleProgress * segmentProgress(moduleDepth, 0.3 * MODULE_DEPTH, 0.7 * MODULE_DEPTH) * inStack,
          apiProgress * segmentProgress(apiDepth - moduleDepth, 0.3 * MODULE_DEPTH, 0.7 * MODULE_DEPTH) * inStack,
          segmentProgress(uiDrop, 0.5, 0.98) * (1 - segmentProgress(t, K.shipIn[0] - 0.05, K.shipIn[0] + 0.04))
        ];
        layers.forEach((_, i) => {
          const shown = named[i] * beforeMatching;
          const label = view.labelsText[i];
          const beside = i === 0 ? easeSegment(t, K.tilt) : i === 3 ? 1 - flattened : 1;
          opacity(label, shown > 0 ? (current.labelHover < 0 || current.labelHover === i ? 1 : 0.3) : 0);
          style(label, 'pointerEvents', shown > 0.6 && beside === 1 && tilted > 0.9 ? 'auto' : 'none');
          if (shown < 0.05 && current.labelHover === i) current.labelHover = -1;
          if (shown <= 0) return;
          const corner = t < (drawsBack + drawnBack) / 2 ? READ_CORNER : MAP_CORNER;
          const [cornerX, cornerY] = i === 0 ? corner.map((at) => at * (1 - beside)) : [0, 0];
          const [at, y] = project(cornerX, cornerY, depths[i]);
          // Turned by hand, another corner of its sheet or of one over it can come out farther to the left.
          const lefts = depths
            .filter((_, j) => j >= i && visibility[j] > 0)
            .map((z) => project(0, WINDOW_HEIGHT, z)[0]);
          const x = beside === 1 ? Math.min(at, ...lefts) : at;
          style(
            label,
            'transform',
            `translate(calc(${(x + BESIDE[0] * beside).toFixed(1)}px - ${(100 * beside).toFixed(1)}%),${(y + lerp(ABOVE, BESIDE[1], beside)).toFixed(1)}px)`
          );
          riseName(view.letters[i], shown);
          // The fact goes from beside the name to under it while it cannot be seen.
          const fact = view.facts[i];
          if (fact.classList.contains('is-beside') !== beside < 0.5) fact.classList.toggle('is-beside', beside < 0.5);
          const known =
            i === 0 ? segmentProgress(t, drawnBack - 0.02, drawnBack + 0.06) : segmentProgress(shown, 0.5, 1);
          opacity(fact, known * segmentProgress(Math.abs(beside - 0.5), 0.3, 0.5));
        });
        // Live, the window has the name of what it has become.
        const isLive = segmentProgress(t, K.live + 0.03, K.live + 0.16) * (1 - segmentProgress(t, 8.02, 8.11));
        riseName(view.liveLetters, isLive);
        opacity(view.since, segmentProgress(isLive, 0.5, 1));
        riseName(view.matchLetters, segmentProgress(zoom, 0.9, 1));
        return {
          tilted,
          flattened,
          matching,
          interfaceDepth,
          interfaceOpacity: segmentProgress(uiDrop, 0, 0.12) * lerp(1, weights[3], stands),
          active: damping || reaching || swinging || (!reducedMotion && !!focus)
        };
      }
    }),
    []
  );

  return (
    <>
      <div className="proc-scene" ref={sceneRef}>
        <div className="proc-stack" ref={stackRef}>
          <Schema ref={schemaPlane} invalidate={invalidate} />
          {children}
        </div>
        {matching}
      </div>
      <div className="proc-layers" ref={labelsRef} aria-hidden="true">
        <div className="proc-mname">{moduleByName.matching.name}</div>
        <div className="proc-live-name">
          <PartName>{projectRows[0][0]}</PartName>
          <small className="is-beside">{projectRows[0][1]}</small>
        </div>
        <div className="proc-mtitle">
          <PartName>{moduleByName.matching.name}</PartName>
        </div>
        <div className="proc-tag">
          <b />
          <span />
        </div>
        {layers.map(([name, count], index) => (
          <div
            className="lay"
            data-hover
            key={name}
            onPointerEnter={() => {
              state.current.labelHover = index;
              invalidate();
            }}
            onPointerLeave={() => {
              if (state.current.labelHover === index) {
                state.current.labelHover = -1;
                invalidate();
              }
            }}>
            <PartName answers>{name}</PartName>
            <small>{count}</small>
          </div>
        ))}
      </div>
    </>
  );
});
