import './backend.css';

import type { ReactNode, RefObject } from 'react';
import { forwardRef, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import type { GlassBox } from '@/components/glass/glass-box';
import type { Hint } from '@/components/motion/cursor-words';
import { LIGHT, type Pile } from '@/components/space/pile';
import { layers } from '@/data/cinematic/home-process';
import { projectRows } from '@/data/cinematic/home-reel';
import { easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { beatAt, type Parts } from '@/lib/cinematic/score';
import { clientToStage, intoGrown } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';
import { hintWanted, learnHint } from '@/lib/hints';

import { attribute, opacity, style } from '../frame-dom';
import { hangKeys, hangPairs } from '../space/around';
import {
  containsQuad,
  inBlock,
  makeStackProjection,
  moduleByName,
  modules,
  quadCorners,
  stackMatrix,
  stackView,
  tableRects,
  TILE_HEIGHT,
  TILE_WIDTH,
  underBoard
} from './backend-geometry';
import { WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';
import { PartName } from './part-name';
import { Schema, type SchemaHandle } from './schema';
import { RISE, stackCamera, stackMoment, stackTransform } from './stack-camera';
import { createStackFocus, settling } from './stack-focus';
import { cacheLabels, paintMatchName, paintNames, paintTip } from './stack-labels';
import { KEY, layStack, LIFTS, PAPER } from './stack-scene';
import { createStackTurn } from './stack-turn';
import { inWindow, stageSheet } from './stage-box';
import type { Clocks, Layer } from './tours';

/** What the pointer is told on the stack, until it has been turned. */
const TURN_HINT: Hint = { key: 'stack', words: 'Turn it' };
/** And before that, that its layers can be pressed. */
const PLAY_HINT: Hint = { key: 'layers', words: 'Press a layer' };
/** The room round a small table for its glass, and how round that is. */
const TABLE_ROOM = 4;
const TABLE_CORNER = 6;
/** The loose keys round the stack go by at this pace, for each thousand pixels of the scroll. */
const KEYS_PASS = 0.85;

/** Beside a layer's name: it plays. */
const PlayMark = () => (
  <i className="lay-play" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="9" height="9">
      <path d="M6 3.4v17.2L20.5 12z" fill="currentColor" />
    </svg>
  </i>
);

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
  paint(frame: HomeFrame, pile: Pile, parts: Parts, playing: Clocks | null): StackPaint | undefined;
  /** The key, the routes or the table under the pointer, as it lies in the standing stack. */
  outline(): GlassBox | null;
  /** What the pointer, on the standing stack, is told about it. */
  hint(x: number, y: number): Hint | null;
}

export const Backend = forwardRef<
  BackendHandle,
  {
    children: ReactNode;
    matching: ReactNode;
    sceneRef: RefObject<HTMLDivElement | null>;
    invalidate: () => void;
    /** A layer of the standing stack was pressed. */
    onPlay: (layer: Layer) => void;
  }
>(function Backend({ children, matching, sceneRef, invalidate, onPlay }, ref) {
  const schemaPlane = useRef<SchemaHandle>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const dom = useRef<({ stack: HTMLDivElement; data: HTMLDivElement } & ReturnType<typeof cacheLabels>) | null>(null);
  const state = useRef({
    labelHover: -1,
    weights: layers.map(() => 1),
    /** Whether it can be taken and turned now, and whether a point of the window is on it. */
    stands: false,
    block: null as ((x: number, y: number) => boolean) | null,
    /** The layer at a point of the window, the upper one where two lie over each other. */
    layerAt: null as ((x: number, y: number) => Layer | null) | null,
    turn: createStackTurn(),
    /** Whether the tables that are read were in sight in the last frame, and still moving by themselves. */
    readable: false,
    reaching: false,
    /** The part of the stack under the pointer, as the last frame drew it. */
    outline: null as GlassBox | null,
    focus: createStackFocus()
  });

  useLayoutEffect(() => {
    const data = schemaPlane.current?.element();
    const stack = stackRef.current;
    const labels = labelsRef.current;
    if (data && stack && labels) dom.current = { stack, data, ...cacheLabels(labels) };
    return () => {
      dom.current = null;
    };
  }, []);

  const play = useEffectEvent((layer: Layer) => {
    learnHint(PLAY_HINT.key);
    state.current.labelHover = -1;
    onPlay(layer);
  });
  // While the requests play, a module that is pressed gets a crowd of its own.
  useEffect(() => {
    const press = ({ button, target }: PointerEvent) => {
      if (button !== 0 || !(target instanceof Element) || target.closest('a,button')) return;
      if (state.current.focus.press()) invalidate();
    };
    window.addEventListener('pointerdown', press);
    return () => window.removeEventListener('pointerdown', press);
  }, [invalidate]);
  useEffect(
    () =>
      onGrab<Point & { readonly layer: Layer | null }>({
        take({ target, clientX, clientY }) {
          const { stands, turn, layerAt } = state.current;
          if (!stands || !(target instanceof Element) || !target.closest('.cin-home-pin')) return null;
          return target.closest('a,button') ? null : { ...turn.at(), layer: layerAt?.(clientX, clientY) ?? null };
        },
        move(from, by) {
          state.current.turn.draw(from, by);
          learnHint(TURN_HINT.key);
          invalidate();
        },
        drop(_, __, speed) {
          state.current.turn.letGo(speed);
          invalidate();
        },
        press({ layer }) {
          if (layer !== null) play(layer);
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
        if (!stands || !block?.(x, y)) return null;
        return hintWanted(PLAY_HINT.key) ? PLAY_HINT : TURN_HINT;
      },
      paint(frame, pile, { turns, arrive, app: made }, playing) {
        const view = dom.current;
        if (!view) return;
        const { t, dt, pointer, reducedMotion, geometry } = frame;
        const current = state.current;
        const moment = stackMoment(t);
        const { flattened, stands, tilted, uiDrop, moduleProgress, apiProgress, matching, zoom } = moment;
        const near = playing?.near ?? 0;
        const { moduleDepth, apiDepth, interfaceDepth, overMatching, aroundMatching, standing, apiReveal } = moment;
        // Turned by hand, it swings back to its place, and is let go when the film goes on.
        const stood = current.stands;
        current.stands = tilted === 1 && zoom === 0 && uiDrop === 1 && !reducedMotion && !playing;
        if (stood && !current.stands) current.turn.letGo();
        const swinging = current.turn.step(dt, reducedMotion);
        const camera = stackCamera(moment, frame, current.turn.at(), pile.time, near);
        const matrix = stackMatrix(camera);
        const project = makeStackProjection(matrix);
        style(view.stack, 'transform', stackTransform(camera));

        const veiled = 1 - (playing?.veil ?? 0);
        const remain = (1 - segmentProgress(t, K.flat[0] + 0.06, K.flat[1] - 0.02)) * veiled;
        const hovered = pointer.on ? current.labelHover : -1;
        if (labelsRef.current) opacity(labelsRef.current, segmentProgress(arrive, 0.8, 1) * veiled);
        if (labelsRef.current) attribute(labelsRef.current, 'data-plays', String(current.stands));
        const { settle, moving } = settling(frame);
        const weights = current.weights;
        weights.forEach((weight, i) => {
          weights[i] = settle(weight, hovered < 0 || hovered === i ? 1 : 0.14, 0.004, 14);
        });
        const dataProgress = easeSegment(t, K.dataIn);
        // The page draws the tables that are read. Under them lie the same ones as the space draws them, which take over
        // as the board begins to turn.
        const read = 1 - segmentProgress(t, K.tilt[0], K.tilt[0] + 0.05);
        opacity(view.data, dataProgress * read);
        // They answer the pointer only while they lie flat. The class reaches just the tables; switching the plane's own
        // pointer-events, which all its elements inherit, restyled every one of them.
        const live = stands <= 0.05 && dataProgress * read > 0.01;
        if (view.data.classList.contains('is-live') !== live) view.data.classList.toggle('is-live', live);
        // Out of sight they are painted once more, to let go of the pointer, and until what was drawn away hangs again.
        const readable = dataProgress * read > 0;
        const reaching =
          (readable || current.readable || current.reaching) &&
          (schemaPlane.current?.paint(frame, stands > 0.05) ?? false);
        current.readable = readable;
        current.reaching = reaching;

        const depths = [0, moduleDepth, apiDepth, interfaceDepth];
        const visibility = [
          dataProgress * remain * aroundMatching,
          moduleProgress * remain * aroundMatching,
          apiProgress * remain * overMatching,
          segmentProgress(uiDrop, 0, 0.12) * remain
        ];
        paintMatchName(view, moment, project, turns);

        const { focus, hit, pointed, told, running } = current.focus.step(frame, pile, {
          ...moment,
          project,
          settle,
          onName: hovered >= 0,
          calls: playing?.calls ?? 0,
          near,
          mapped: schemaPlane.current?.pointed() ?? -1
        });
        const { tones, lifts, routes, lit, traffic } = current.focus;
        current.layerAt = (x, y) => {
          const point = intoGrown(clientToStage(geometry, { x, y }), geometry.grow);
          const on = [...depths.keys()].reverse().find((level) => {
            const corners = quadCorners(project, 0, 0, WINDOW_WIDTH, WINDOW_HEIGHT, depths[level]);
            return containsQuad(corners, point);
          });
          return on === undefined ? null : (on as Layer);
        };
        current.block = (x, y) =>
          inBlock(project, intoGrown(clientToStage(geometry, { x, y }), geometry.grow), apiDepth);

        // The pointer's glass lies on what it is on: a key as far up as that has come, a module's routes, a table.
        // Nothing here answers a press while the stack is on its way, and the glass takes no shape of it.
        current.outline = null;
        const answers = current.stands || (near > 0 && current.focus.calls());
        if (!answers) current.outline = null;
        else if (pointed >= 0) {
          // A table is small and turns white, so the glass is round it.
          const [left, top, width, height] = tableRects[pointed];
          const [wide, high] = [width + 2 * TABLE_ROOM, height + 2 * TABLE_ROOM];
          const depth = hit ? PAPER[0] + PAPER[1] * lit[pointed] : 0;
          const corners = quadCorners(project, left - TABLE_ROOM, top - TABLE_ROOM, wide, high, depth);
          current.outline = stageSheet(geometry, corners, TABLE_CORNER, TABLE_ROOM);
        } else if (hit?.kind === 'module' || hit?.kind === 'api') {
          const { centerX, centerY } = hit.module;
          const [width, height] = [TILE_WIDTH - KEY.gap, TILE_HEIGHT - KEY.gap];
          const up = hit.kind === 'api' ? apiDepth : moduleDepth + RISE + LIFTS * lifts[modules.indexOf(hit.module)];
          const corners = quadCorners(project, centerX - width / 2, centerY - height / 2, width, height, up);
          // Up there the board of the routes may be over a part of the key, and it would be over the glass.
          const over = hit.kind === 'module' && apiReveal > 0 && underBoard(project, corners, apiReveal, apiDepth);
          if (!over) current.outline = stageSheet(geometry, corners, KEY.corner);
        }

        paintTip(view, moment, project, { focus, hit, told: told?.about ?? null }, lifts);

        hangKeys(
          pile,
          frame,
          segmentProgress(stands, 0.4, 1) *
            (1 - segmentProgress(zoom, 0, 0.3)) *
            (1 - segmentProgress(t, ...K.above)) *
            veiled,
          // By the page's own way, not by the build's time: that turns back and leaps.
          (frame.scrollUnits - beatAt('layers')) * KEYS_PASS
        );
        hangPairs(
          pile,
          frame,
          segmentProgress(zoom, 0.75, 1) * (1 - segmentProgress(turns, 0.1, 0.7)),
          segmentProgress(t, K.matchIn[0], K.matchOut[1]) * 2 - 1
        );
        pile.view = stackView(geometry, matrix);
        pile.light = LIGHT;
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
          tones,
          lifts,
          routes,
          entered: {
            index: modules.indexOf(moduleByName.matching),
            solid: 1 - segmentProgress(zoom, 0.5, 0.95),
            print: zoom > 0 ? 0 : 1,
            tone: moment.enteredTone
          },
          apiReveal,
          lit,
          mapped: segmentProgress(t, ...K.zoom),
          hanging: segmentProgress(t, 0.9, 1.35),
          pointer: pointer.on && !reducedMotion ? inWindow(pointer.smoothed, geometry) : null,
          core: t >= K.zoom[1] - 0.02 ? 1 : 0,
          traffic,
          flows: near || 1
        });
        // While the requests play it is their layer that is spoken of.
        const named = near > 0 && hovered < 0 ? 2 : hovered;
        paintNames(view, t, moment, project, depths, visibility, named, made, told?.counted ?? null);
        return {
          tilted,
          flattened,
          matching,
          interfaceDepth,
          interfaceOpacity: segmentProgress(uiDrop, 0, 0.12) * lerp(1, weights[3], stands),
          active: moving() || reaching || swinging || (!reducedMotion && running)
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
      <div className="proc-layers" ref={labelsRef}>
        <div className="proc-mname" aria-hidden="true">
          {moduleByName.matching.name}
        </div>
        <div className="proc-live-name" aria-hidden="true">
          <PartName>{projectRows[0].name}</PartName>
          <small className="is-beside">{projectRows[0].years}</small>
        </div>
        <div className="proc-mtitle" aria-hidden="true">
          <PartName>{moduleByName.matching.name}</PartName>
        </div>
        <div className="proc-tag" aria-hidden="true">
          <b />
          <span />
        </div>
        {layers.map(([name, count], index) => (
          <button
            type="button"
            className="lay"
            aria-label={`${name}, ${count}: play`}
            key={name}
            onClick={() => onPlay(index as Layer)}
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
            <PlayMark />
          </button>
        ))}
      </div>
    </>
  );
});
