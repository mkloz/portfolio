import './process.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import type { GlassBox, Hint } from '@/components/motion/cursor';
import type { Pile } from '@/components/space/pile';
import { accessibleProcess } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import { easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { opacity, style } from '../frame-dom';
import { REEL_IMAGE_HEIGHT, reelDim, reelEye, reelScale } from '../reel/geometry';
import { hangPictures } from '../space/around';
import { Backend, type BackendHandle } from './backend';
import { REEL_CROP, WINDOW_HEIGHT } from './geometry';
import { Interface, type InterfaceHandle } from './interface';
import { Matching, type MatchingHandle } from './matching';
import { Ship, ShipBehind, type ShipHandle } from './ship';
import { ALL_TESTS } from './test-counts';

export interface ProcessReelFrame {
  /** The reel's drum pose for its first row. Coordinates use the 1440×900 stage. */
  readonly firstRow: { readonly y: number; readonly z: number; readonly angle: number };
  /** Fractional distance from row zero, including the drum's exit movement. */
  readonly cursor: number;
  /** How far the reel has its first picture in colour, for being pointed at. The live app is in colour of itself while
   * its row stands in the middle, so this only matters once the row has moved on. */
  readonly color: number;
}

export interface ProcessHandle {
  /** Rebuild size-dependent caches after stage layout and once the cinematic fonts are ready. */
  measure(geometry: StageGeometry): void;
  /** Called by the home scheduler alongside the other stage participants. */
  paint(frame: HomeFrame, pile: Pile, reel?: ProcessReelFrame): FrameDemand;
  /** The original window becomes the reel image, including its crop and drum positioning. */
  interfaceElement(): HTMLDivElement | null;
  /** The shape of what is drawn under the pointer: a part of the stack, or a pair of the matching. */
  outline(): GlassBox | null;
  /** A word about the drawn thing under the pointer. */
  hint(x: number, y: number): Hint | null;
  /** Where keyboard focus lands when someone jumps to the section. */
  focusTarget(): HTMLElement | null;
  /** Do ahead of time, while the page is idle, the work the section would otherwise do on its first frame. */
  prepare(): void;
}

interface ProcessProps {
  readonly invalidate: () => void;
  /** Pointer selection on the live panel. The reel supplies the equivalent native link. */
  readonly onSelectFindafew?: () => void;
}

const REEL_FALLBACK = { firstRow: { y: 450, z: 0, angle: 0 }, cursor: 0, color: 0 };
const SHIP_WINDOW_SCALE = 0.42;
const SHIP_WINDOW_SHIFT = 462;
/** While it ships, the build hangs beside the pipeline as the hero's pictures do, turned a little to the viewer. In
 * degrees; it swings flat as it goes live. */
const SHIP_WINDOW_TURN = { pitch: 7, yaw: -19, roll: 3.5 } as const;
/** How far the pipeline and the window beside it give to the pointer, in degrees. */
const PIPELINE_GIVES = [1.6, 2.6] as const;
const WINDOW_GIVES = [4, 7] as const;
/** How far from the reel's middle the live app's row keeps its colour whole, and where it has gone back to grey. */
const COLOR_LEAVES = [0.3, 0.9] as const;

export const Process = forwardRef<ProcessHandle, ProcessProps>(function Process({ invalidate, onSelectFindafew }, ref) {
  const backend = useRef<BackendHandle>(null);
  const matching = useRef<MatchingHandle>(null);
  const appWindow = useRef<InterfaceHandle>(null);
  const ship = useRef<ShipHandle>(null);
  const scene = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const section = useRef<HTMLElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  const pipeline = useRef<HTMLElement[]>([]);
  useLayoutEffect(() => {
    pipeline.current = Array.from(section.current?.querySelectorAll<HTMLElement>('.proc-ship') ?? []);
  }, []);
  const settledBackend = useRef<ReturnType<BackendHandle['paint']>>(undefined);

  useImperativeHandle(
    ref,
    () => ({
      measure(geometry) {
        const density = Math.max(1, geometry.scale * geometry.grow * geometry.viewport.dpr);
        matching.current?.measure(density);
        appWindow.current?.measure();
      },
      paint(frame, pile, reel = REEL_FALLBACK) {
        const panel = scene.current;
        if (!panel) return;
        const { t, geometry, pointer, reducedMotion } = frame;
        // The stack stops changing after parallax hands off to the finished reel.
        const flatAndStill = t >= K.toRow[0];
        const stack = (flatAndStill && settledBackend.current) || backend.current?.paint(frame, pile);
        settledBackend.current = flatAndStill && !stack?.active ? stack : undefined;
        const matchingMoving = matching.current?.paint(frame, stack?.matching ?? 0);
        const shipMoving = ship.current?.paint(frame, pile);
        const shipIn = easeSegment(t, K.shipIn) * (1 - easeSegment(t, K.shipOut));
        const toRow = easeSegment(t, K.toRow);
        // The app's own pictures hang round its window while it is built, and again, in colour, once it is live.
        hangPictures(
          pile,
          frame,
          segmentProgress(t, K.flat[1] - 0.08, K.flat[1] + 0.1) * (1 - segmentProgress(t, K.shipIn[0], K.shipIn[1])) +
            segmentProgress(t, K.shipOut[0], K.shipOut[1]) * (1 - segmentProgress(t, K.toRow[0], K.toRow[0] + 0.24)),
          t < K.ship0
            ? segmentProgress(t, K.flat[1], K.shipIn[1]) - 0.5
            : segmentProgress(t, K.shipOut[0], K.toRow[1]) - 0.4,
          segmentProgress(t, ...K.sweep)
        );
        // The tests that let it out stay on as specks in the dark, until its row comes.
        if (t >= K.panelOut[0] && t < K.toRow[1])
          pile.specks = { count: ALL_TESTS, shown: 1 - segmentProgress(t, K.toRow[0], K.toRow[1] - 0.2) };
        const scale = lerp(
          geometry.grow * lerp(1, SHIP_WINDOW_SCALE, shipIn),
          (reelScale(reel.cursor) * REEL_IMAGE_HEIGHT) / WINDOW_HEIGHT,
          toRow
        );
        const dx = lerp(geometry.grow * lerp(0, SHIP_WINDOW_SHIFT, shipIn), projectRows[0][4], toRow);
        const { y, z, angle } = reel.firstRow;
        const translate = 'translate(' + dx.toFixed(1) + 'px,' + (y - 450).toFixed(1) + 'px)';
        const lookX = reducedMotion ? 0 : pointer.smoothed.x;
        const lookY = reducedMotion ? 0 : pointer.smoothed.y;
        const turned = shipIn > 0 && toRow === 0;
        const eye = reelEye(frame);
        const [eyeX, eyeY] = [eye.x - 720, eye.y - 450].map((from) => from.toFixed(1));
        const perspective = angle
          ? `translate(${eyeX}px,${eyeY}px) perspective(1000px) translate(${-eyeX}px,${-eyeY}px) `
          : turned
            ? 'perspective(1400px) '
            : '';
        const rotation = angle
          ? ' translateZ(' + z.toFixed(1) + 'px) rotateX(' + angle.toFixed(2) + 'deg)'
          : turned
            ? ` rotateX(${((SHIP_WINDOW_TURN.pitch - lookY * WINDOW_GIVES[0]) * shipIn).toFixed(2)}deg)` +
              ` rotateY(${((SHIP_WINDOW_TURN.yaw + lookX * WINDOW_GIVES[1]) * shipIn).toFixed(2)}deg)` +
              ` rotate(${(SHIP_WINDOW_TURN.roll * shipIn).toFixed(2)}deg)`
            : '';
        const distance = Math.abs(reel.cursor);
        const visible = toRow >= 1 ? 1 - segmentProgress(distance, 2.15, 2.9) : 1;
        opacity(panel, visible);
        // Hidden, the scene's two and a half thousand elements are skipped: nothing in it takes focus or the pointer
        // or is read out, as with inert, but switching inert restyled every one of them.
        style(panel, 'contentVisibility', visible <= 0.002 ? 'hidden' : 'visible');
        // Out of sight, the scene keeps what it last showed; the frame that brings it back writes the rest.
        const moving = matchingMoving || shipMoving || stack?.active;
        if (visible <= 0.002) return moving ? 'active' : undefined;
        style(panel, 'transform', perspective + translate + rotation + ' scale(' + scale.toFixed(4) + ')');
        const crop = REEL_CROP * toRow;
        // The pipeline gives to the pointer a little.
        if (t > K.shipIn[0] && t < K.panelOut[1]) {
          const gives =
            `perspective(2400px) rotateX(${(-lookY * PIPELINE_GIVES[0] * shipIn).toFixed(2)}deg) ` +
            `rotateY(${(lookX * PIPELINE_GIVES[1] * shipIn).toFixed(2)}deg) scale(var(--grow))`;
          for (const side of pipeline.current) style(side, 'transform', gives);
        }
        style(
          panel,
          'filter',
          toRow >= 1 && distance > 0.01
            ? `brightness(${(1 - reelDim(distance)).toFixed(3)}) blur(${Math.max(0, (distance - 1.1) * 5).toFixed(2)}px)`
            : 'none'
        );
        style(
          panel,
          'clipPath',
          toRow > 0 ? `inset(0px ${crop.toFixed(1)}px round ${lerp(14, 0, toRow).toFixed(1)}px)` : 'none'
        );
        if (stack) {
          appWindow.current?.paint(frame, {
            stack,
            selectable: easeSegment(t, K.workIn) > 0.6 && distance < 2,
            centred: distance < 0.2,
            rowProgress: toRow,
            color: Math.max(1 - segmentProgress(distance, ...COLOR_LEAVES), reel.color)
          });
        }
        return moving ? 'active' : undefined;
      },
      interfaceElement: () => appWindow.current?.element() ?? null,
      outline: () => backend.current?.outline() ?? matching.current?.outline() ?? null,
      hint: (x, y) => backend.current?.hint(x, y) ?? null,
      prepare() {
        matching.current?.prepare();
      },
      focusTarget: () => summary.current
    }),
    []
  );

  return (
    <section ref={section} className="cin-process" aria-labelledby="cinematic-process-heading">
      <div className="proc-summary">
        <h2 id="cinematic-process-heading" tabIndex={-1} ref={summary}>
          {accessibleProcess.heading}
        </h2>
        {accessibleProcess.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <ShipBehind ref={behind} />
      <Backend
        ref={backend}
        sceneRef={scene}
        invalidate={invalidate}
        matching={<Matching ref={matching} invalidate={invalidate} />}>
        <Interface ref={appWindow} onSelect={onSelectFindafew} />
      </Backend>
      <Ship ref={ship} invalidate={invalidate} behind={behind} />
    </section>
  );
});
