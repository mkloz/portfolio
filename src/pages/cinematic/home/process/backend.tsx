import './backend.css';

import type { ReactNode, RefObject } from 'react';
import { forwardRef, useId, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { dampingFactor, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { intoGrown, STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';
import { HOME_OUTER_FOCUS, HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { all, attribute, opacity, required, resizeCanvas, style } from '../frame-dom';
import { BackendApiLayer } from './backend-api-layer';
import { drawConnections, measureBackendFonts } from './backend-connections';
import {
  findStackHit,
  makeStackProjection,
  moduleByName,
  type ModuleFocus,
  modules,
  type StackCamera,
  TILE_HEIGHT,
  TILE_WIDTH
} from './backend-geometry';
import { MATCH_HEADING_X, MATCH_HEADING_Y, MATCH_ZOOM_END, WINDOW_CX, WINDOW_CY, WINDOW_WIDTH } from './geometry';
import { Schema, type SchemaHandle } from './schema';

const MODULE_DEPTH = 300;
const API_DEPTH = 600;
const INTERFACE_DEPTH = 900;
const INTERFACE_ENTRY_DEPTH = 520;
const LAYER_LABEL_X = 250;
/** How large the tilted stack is drawn: three sheets fill the stage, and it draws back to fit the fourth. */
const STACK_SCALE = 0.58;
const STACK_SCALE_FULL = 0.46;
/** Where the tilted stack stands: right of the middle, to leave its labels room, and lower as it gets taller. */
const STACK_X = 72;
const STACK_Y = 98;
const STACK_Y_FULL = 138;
const FOCUS_MODULES = ['chat', 'plans', 'group-proposals'] as const;
/** The module card's text inset, as in backend.css. */
const TILE_PADDING_X = 12;
const TILE_PADDING_Y = 10;
const layers = [
  ['Data', '127 tables'],
  ['Modules', '28 + core'],
  ['API', '287 routes'],
  ['Interface', '']
] as const;

function getDom(stack: HTMLDivElement, labels: HTMLDivElement, canvas: HTMLCanvasElement, data: HTMLDivElement) {
  return {
    stack,
    data,
    labels,
    canvas,
    context: canvas.getContext('2d'),
    sheen: required<HTMLDivElement>(data, '.sheen'),
    mods: required<HTMLDivElement>(stack, '.proc-pMods'),
    api: required<HTMLDivElement>(stack, '.proc-pApi'),
    moduleTiles: all<HTMLDivElement>(stack, '.mod'),
    matchTile: required<HTMLDivElement>(stack, '.mod.hl'),
    matchName: required<HTMLDivElement>(labels, '.proc-mname'),
    clip: required<SVGRectElement>(stack, '.proc-api-clip'),
    fronts: all<HTMLDivElement>(stack, '.slab.sf'),
    sides: all<HTMLDivElement>(stack, '.slab.ss'),
    labelsText: all<HTMLDivElement>(labels, '.lay'),
    names: all<HTMLElement>(labels, '.lay b'),
    leaders: all<SVGLineElement>(labels, 'line'),
    dots: all<SVGCircleElement>(labels, 'circle')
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
  measure(density: number): void;
  paint(frame: HomeFrame<unknown>): StackPaint | undefined;
  /** Work out ahead of time, while the page is idle, what the schema would on its zoom's first frame. */
  prepare(): void;
}

export const Backend = forwardRef<
  BackendHandle,
  { children: ReactNode; matching: ReactNode; sceneRef: RefObject<HTMLDivElement | null>; invalidate: () => void }
>(function Backend({ children, matching, sceneRef, invalidate }, ref) {
  const schemaPlane = useRef<SchemaHandle>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dom = useRef<ReturnType<typeof getDom> | null>(null);
  const clipId = useId();
  const state = useRef({
    density: 1,
    canvasOn: false,
    labelHover: -1,
    weights: layers.map(() => 1),
    pointerX: NaN,
    pointerY: NaN,
    engaged: false
  });

  useLayoutEffect(() => {
    const data = schemaPlane.current?.element();
    const canvas = canvasRef.current;
    const stack = stackRef.current;
    const labels = labelsRef.current;
    if (data && canvas && stack && labels) dom.current = getDom(stack, labels, canvas, data);
    return () => {
      dom.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      measure(density) {
        const view = dom.current;
        if (!view) return;
        state.current.density = density;
        resizeCanvas(view.canvas, STAGE_WIDTH, STAGE_HEIGHT, density);
        if (view.context) measureBackendFonts(view.context);
      },
      prepare: () => schemaPlane.current?.prepare(),
      paint(frame) {
        const view = dom.current;
        if (!view) return;
        const { t, T, now, dt, pointer, reducedMotion, geometry } = frame;
        const current = state.current;
        const flattened = easeSegment(t, K.flat);
        const tilted = easeSegment(t, K.tilt) * (1 - flattened);
        const uiDrop = easeSegment(t, K.uiDrop);
        const moduleProgress = easeSegment(t, K.mods);
        const apiProgress = easeSegment(t, K.api);
        const matching = Math.min(easeSegment(t, K.matchIn), 1 - easeSegment(t, K.matchOut));
        // The camera lands on the matching card in the first part of the zoom and holds while the panel fades in.
        const zoom = segmentProgress(matching, 0, MATCH_ZOOM_END);
        const matchingModule = moduleByName.matching;
        const moduleDepth = lerp(0, MODULE_DEPTH, moduleProgress) * (1 - flattened);
        const apiDepth = lerp(moduleDepth, API_DEPTH * (1 - flattened), apiProgress);
        const interfaceDepth =
          lerp(INTERFACE_DEPTH + INTERFACE_ENTRY_DEPTH, INTERFACE_DEPTH, uiDrop) * (1 - flattened) + 0.5;
        const scale = lerp(1, lerp(STACK_SCALE, STACK_SCALE_FULL, uiDrop), tilted);
        const parallax = reducedMotion
          ? 0
          : segmentProgress(t, 0.95, 1.1) * (1 - segmentProgress(t, 8, 8.12)) * (1 - zoom);
        const camera: StackCamera = {
          x: STACK_X * tilted * (1 - zoom),
          y: lerp(0, lerp(STACK_Y, STACK_Y_FULL, uiDrop), tilted) * (1 - zoom),
          scale: Math.exp(lerp(Math.log(scale), Math.log(WINDOW_WIDTH / TILE_WIDTH), zoom)),
          pitch: 60 * tilted * (1 - zoom) - pointer.smoothed.y * 2.4 * parallax,
          yaw: pointer.smoothed.x * 3.4 * parallax,
          roll: -34 * tilted * (1 - zoom),
          targetX: lerp(WINDOW_CX, matchingModule.centerX, zoom),
          targetY: lerp(WINDOW_CY, matchingModule.centerY, zoom),
          targetZ: moduleDepth * zoom
        };
        const project = makeStackProjection(camera);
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

        const remain = 1 - segmentProgress(t, 4.98, 5.1);
        const aroundMatching = 1 - segmentProgress(zoom, 0.08, 0.5);
        const weights = current.weights;
        let damping = false;
        weights.forEach((weight, i) => {
          const target = current.labelHover < 0 || current.labelHover === i ? 1 : 0.14;
          const next = lerp(weight, target, reducedMotion ? 1 : dampingFactor(dt, 14));
          if (Math.abs(target - next) > 0.004) damping = true;
          weights[i] = Math.abs(target - next) > 0.004 ? next : target;
        });
        const dataProgress = easeSegment(t, K.dataIn);
        const sheen = segmentProgress(t, K.zoom[0] + 0.06, K.zoom[1] + 0.08);
        opacity(view.data, dataProgress * remain * aroundMatching * weights[0]);
        opacity(view.mods, moduleProgress * remain * weights[1]);
        opacity(view.api, apiProgress * remain * aroundMatching * weights[2]);
        opacity(view.sheen, sheen);
        style(view.data, 'transform', 'translateZ(0px)');
        style(view.mods, 'transform', 'translateZ(' + moduleDepth.toFixed(1) + 'px)');
        style(view.api, 'transform', 'translateZ(' + apiDepth.toFixed(1) + 'px)');
        style(view.data, 'backgroundColor', 'rgba(7,7,7,' + lerp(1, 0.95, tilted).toFixed(3) + ')');
        style(view.mods, 'backgroundColor', 'rgba(8,8,8,' + (lerp(1, 0.95, tilted) * aroundMatching).toFixed(3) + ')');
        style(view.api, 'backgroundColor', 'rgba(9,9,9,' + lerp(1, 0.95, tilted).toFixed(3) + ')');
        style(
          view.data,
          'boxShadow',
          'inset 0 1px 0 rgba(255,255,255,' + (0.07 * sheen).toFixed(3) + '),0 40px 120px -30px rgba(0,0,0,.95)'
        );
        style(view.mods, 'boxShadow', matching > 0 ? 'none' : '');
        [view.data, view.mods, view.api].forEach((plane, i) => {
          style(
            plane,
            'borderColor',
            'rgba(255,255,255,' +
              (
                lerp(0.11, 0.42, tilted) *
                (i === 1 ? aroundMatching : 1) *
                (current.labelHover === i ? 1.6 : 1)
              ).toFixed(3) +
              ')'
          );
          style(plane, 'borderRadius', lerp(14, 2, tilted).toFixed(1) + 'px');
        });
        // The schema's tables answer the pointer only while it lies flat. The class reaches just the tables; switching
        // the plane's own pointer-events, which its two thousand elements inherit, restyled every one of them.
        const live = tilted <= 0.05 && dataProgress * remain * aroundMatching > 0.01;
        if (view.data.classList.contains('is-live') !== live) view.data.classList.toggle('is-live', live);
        style(
          view.mods,
          'pointerEvents',
          tilted > 0.9 && matching < 0.05 && moduleProgress * remain > 0.01 ? 'auto' : 'none'
        );
        schemaPlane.current?.paint(frame, tilted > 0.05);

        const depths = [0, moduleDepth, apiDepth, interfaceDepth];
        const visibility = [
          dataProgress * remain * aroundMatching,
          moduleProgress * remain * aroundMatching,
          apiProgress * remain * aroundMatching,
          uiDrop
        ];
        const thickness = segmentProgress(tilted, 0.15, 0.8);
        layers.forEach((_, i) => {
          const visible = visibility[i] * thickness * weights[i];
          opacity(view.fronts[i], visible);
          opacity(view.sides[i], visible);
          if (visible > 0) {
            const depth = depths[i].toFixed(1);
            style(view.fronts[i], 'transform', 'translateZ(' + depth + 'px) rotateX(-90deg)');
            style(view.sides[i], 'transform', 'translateZ(' + depth + 'px) rotateY(-90deg)');
          }
        });
        view.moduleTiles.forEach((element, i) =>
          opacity(
            element,
            segmentProgress(t, K.mods[0] + 0.04 + i * 0.006, K.mods[0] + 0.1 + i * 0.006) *
              (modules[i] === matchingModule ? 1 : aroundMatching)
          )
        );
        // The glow goes before the card grows, or the zoom would blow it up into a haze.
        const matchingHighlight = segmentProgress(t, ...K.hlMatch) * (1 - segmentProgress(zoom, 0, 0.4));
        const upper = Math.round(lerp(38, 6, zoom));
        const lower = Math.round(lerp(15, 6, zoom));
        style(
          view.matchTile,
          'background',
          'linear-gradient(160deg,rgb(' +
            upper +
            ',' +
            upper +
            ',' +
            upper +
            '),rgb(' +
            lower +
            ',' +
            lower +
            ',' +
            lower +
            '))'
        );
        style(
          view.matchTile,
          'borderColor',
          'rgba(255,255,255,' + (1 - segmentProgress(zoom, 0.25, 0.75)).toFixed(3) + ')'
        );
        // Once the zoom starts, the card's name is drawn above the stack instead: it keeps to the card's corner
        // at a readable size and stays on as the panel's heading.
        style(view.matchTile, 'color', zoom > 0 ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,1)');
        opacity(view.matchName, zoom > 0 ? 1 : 0);
        if (zoom > 0) {
          const left = matchingModule.centerX - TILE_WIDTH / 2;
          const top = matchingModule.centerY - TILE_HEIGHT / 2;
          const [cx, cy] = project(left, top, moduleDepth);
          const [rx, ry] = project(left + TILE_WIDTH, top, moduleDepth);
          const [bx, by] = project(left, top + TILE_HEIGHT, moduleDepth);
          const across = [(rx - cx) / TILE_WIDTH, (ry - cy) / TILE_WIDTH];
          const down = [(bx - cx) / TILE_HEIGHT, (by - cy) / TILE_HEIGHT];
          const spread = Math.hypot(across[0], across[1]);
          const size = Math.min(1, 1 / spread);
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
        style(view.matchTile, 'borderRadius', lerp(8, 2, zoom).toFixed(2) + 'px');
        style(
          view.matchTile,
          'boxShadow',
          '0 0 ' +
            (34 * matchingHighlight).toFixed(1) +
            'px rgba(255,255,255,' +
            (0.55 * matchingHighlight).toFixed(2) +
            ')'
        );
        const apiReveal = easeSegment(t, [K.api[0] + 0.05, K.api[1]]);
        attribute(view.clip, 'width', (WINDOW_WIDTH * apiReveal).toFixed(1));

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
                moduleDepth,
                apiDepth,
                apiProgress > 0.5 ? apiReveal : 0
              )
            : null;
        if (hit?.kind === 'api' || hit?.kind === 'module') {
          focus = { module: hit.module, progress: 0.8, hover: true, api: hit.kind === 'api' };
        } else if (hit) focus = null;
        const depthVisibility = tilted * (1 - zoom);
        const hasConnections = depthVisibility > 0.01;
        if (view.context && (hasConnections || current.canvasOn)) {
          current.canvasOn = hasConnections;
          drawConnections(view.context, {
            now,
            visible: depthVisibility,
            moduleDepth,
            apiDepth,
            interfaceDepth,
            apiProgress,
            interfaceProgress: easeSegment(t, [K.uiDrop[0] + 0.08, K.uiDrop[1]]),
            matchingProgress: focus?.hover && focus.module === matchingModule ? 1 : matchingHighlight,
            focus,
            reducedMotion,
            density: current.density,
            railVisibility: visibility,
            railDepths: depths,
            weights,
            hit,
            project
          });
        }
        const labelVisibility = (1 - segmentProgress(t, 4.86, 4.98)) * (1 - segmentProgress(zoom, 0, 0.16));
        const labelStrengths = [
          segmentProgress(tilted, 0.4, 1) * visibility[0],
          visibility[1],
          visibility[2],
          segmentProgress(uiDrop, 0.45, 1)
        ];
        const newest = uiDrop > 0.5 ? 3 : apiProgress > 0.5 ? 2 : moduleProgress > 0.5 ? 1 : 0;
        layers.forEach((_, i) => {
          const visible = labelStrengths[i] * labelVisibility;
          const [x, y] = project(0, 0, depths[i]);
          const label = view.labelsText[i];
          opacity(label, visible);
          style(label, 'pointerEvents', visible > 0.6 ? 'auto' : 'none');
          if (visible < 0.05 && current.labelHover === i) current.labelHover = -1;
          if (visible > 0) {
            style(label, 'transform', 'translateY(' + (y - 18).toFixed(1) + 'px)');
            const emphasis =
              current.labelHover >= 0 ? (current.labelHover === i ? 1 : 0.3) : i === newest || focus ? 1 : 0.5;
            style(view.names[i], 'opacity', emphasis.toFixed(2));
            attribute(view.leaders[i], 'x1', LAYER_LABEL_X + 12);
            attribute(view.leaders[i], 'x2', (x - 8).toFixed(1));
            attribute(view.leaders[i], 'y1', y.toFixed(1));
            attribute(view.leaders[i], 'y2', y.toFixed(1));
            attribute(view.dots[i], 'cx', x.toFixed(1));
            attribute(view.dots[i], 'cy', y.toFixed(1));
          }
          const emphasis = current.labelHover < 0 || current.labelHover === i ? 1 : 0.4;
          attribute(view.leaders[i], 'opacity', (x - LAYER_LABEL_X > 48 ? visible * 0.42 * emphasis : 0).toFixed(3));
          attribute(view.dots[i], 'opacity', (visible * emphasis).toFixed(3));
        });
        style(view.labels, 'visibility', labelVisibility > 0 ? 'visible' : 'hidden');
        return {
          tilted,
          flattened,
          matching,
          interfaceDepth,
          interfaceOpacity: uiDrop * weights[3],
          active: damping || (!reducedMotion && !!focus)
        };
      }
    }),
    []
  );

  return (
    <>
      <div className="proc-scene" ref={sceneRef}>
        <div className="proc-stack" ref={stackRef}>
          <Schema ref={schemaPlane} />
          <div className="plane proc-pMods" aria-hidden="true">
            <div className="sheen" />
            {modules.map(({ name, centerX, centerY }) => (
              <div
                key={name}
                className={'mod' + (name === 'matching' ? ' hl' : name === 'core' ? ' core' : '')}
                style={{ left: centerX - TILE_WIDTH / 2, top: centerY - TILE_HEIGHT / 2 }}>
                {name.replace(/-/g, ' ')}
              </div>
            ))}
          </div>
          <div className="plane proc-pApi" aria-hidden="true">
            <div className="sheen" />
            <BackendApiLayer clipId={clipId} />
          </div>
          {children}
          {layers.map(([name]) => (
            <div className="slab sf" key={'front-' + name} aria-hidden="true" />
          ))}
          {layers.map(([name]) => (
            <div className="slab ss" key={'side-' + name} aria-hidden="true" />
          ))}
        </div>
        <canvas className="proc-conn" ref={canvasRef} aria-hidden="true" />
        {matching}
      </div>
      <div className="proc-layers" ref={labelsRef} aria-hidden="true">
        <svg width={STAGE_WIDTH} height={STAGE_HEIGHT}>
          {layers.map(([name]) => (
            <line key={name} stroke="#fff" strokeWidth={1} opacity={0} />
          ))}
          {layers.map(([name]) => (
            <circle key={name} r={2.6} fill="#fff" opacity={0} />
          ))}
        </svg>
        <div className="proc-mname">{moduleByName.matching.name}</div>
        {layers.map(([name, count], index) => (
          <div
            className="lay"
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
            <b>{name}</b>
            {count && <span>{count}</span>}
          </div>
        ))}
      </div>
    </>
  );
});
