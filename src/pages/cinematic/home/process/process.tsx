import './process.css';

import { forwardRef, useImperativeHandle, useRef } from 'react';

import { accessibleProcess } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import { easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point, StageGeometry } from '@/lib/cinematic/types';

import { opacity, style } from '../frame-dom';
import { REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH, reelDim, reelScale } from '../reel/geometry';
import { Backend, type BackendHandle } from './backend';
import { inRect, WINDOW_CX, WINDOW_CY, WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';
import { Interface, type InterfaceHandle } from './interface';
import { Matching, type MatchingHandle } from './matching';
import { type ProcessSeekOptions, Ruler, type RulerHandle } from './ruler';
import { Ship, type ShipHandle } from './ship';

export interface ProcessReelFrame {
  /** The reel's drum pose for its first row. Coordinates use the 1440×900 stage. */
  readonly firstRow: { readonly y: number; readonly z: number; readonly angle: number };
  /** Fractional distance from row zero, including the drum's exit movement. */
  readonly cursor: number;
  readonly color: number;
}

export interface ProcessHandle {
  /** Rebuild size-dependent caches after stage layout and once the cinematic fonts are ready. */
  measure(geometry: StageGeometry): void;
  /** Called by the home scheduler alongside the other stage participants. */
  paint(frame: HomeFrame<unknown>, reel?: ProcessReelFrame): FrameDemand;
  /** The original window becomes the reel image, including its crop and drum positioning. */
  interfaceElement(): HTMLDivElement | null;
  /** Where keyboard focus lands when someone jumps to the section. */
  focusTarget(): HTMLElement | null;
  /** Do ahead of time, while the page is idle, the work the section would otherwise do on its first frame. */
  prepare(): void;
}

interface ProcessProps {
  readonly onSeek: (outerTime: number, options: ProcessSeekOptions) => void;
  readonly invalidate: () => void;
  /** Pointer selection on the live panel. The reel supplies the equivalent native link. */
  readonly onSelectFindafew?: () => void;
}

const REEL_FALLBACK = { firstRow: { y: 450, z: 0, angle: 0 }, cursor: 0, color: 0 };
const SHIP_WINDOW_SCALE = 0.36;
const SHIP_WINDOW_SHIFT = 452;

function glarePosition(pointer: Point, shift: number, y: number, scale: number, crop: number): Point | null {
  const x = WINDOW_CX + (pointer.x - 720 - shift) / scale;
  const localY = WINDOW_CY + (pointer.y - y) / scale;
  return inRect([crop, 0, WINDOW_WIDTH - 2 * crop, WINDOW_HEIGHT], { x, y: localY }) ? { x, y: localY } : null;
}

export const Process = forwardRef<ProcessHandle, ProcessProps>(function Process(
  { onSeek, invalidate, onSelectFindafew },
  ref
) {
  const ruler = useRef<RulerHandle>(null);
  const backend = useRef<BackendHandle>(null);
  const matching = useRef<MatchingHandle>(null);
  const appWindow = useRef<InterfaceHandle>(null);
  const ship = useRef<ShipHandle>(null);
  const scene = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const settledBackend = useRef<ReturnType<BackendHandle['paint']>>(undefined);

  useImperativeHandle(
    ref,
    () => ({
      measure(geometry) {
        const density = Math.max(1, geometry.scale * geometry.grow * geometry.viewport.dpr);
        backend.current?.measure(density);
        matching.current?.measure(density);
        appWindow.current?.measure();
      },
      paint(frame, reel = REEL_FALLBACK) {
        const panel = scene.current;
        if (!panel) return;
        const { t, geometry } = frame;
        const rulerMoving = ruler.current?.paint(frame);
        // The stack stops changing after parallax hands off to the finished reel.
        const flatAndStill = t >= K.toRow[0];
        const stack = (flatAndStill && settledBackend.current) || backend.current?.paint(frame);
        settledBackend.current = flatAndStill && !stack?.active ? stack : undefined;
        const matchingMoving = matching.current?.paint(frame, stack?.matching ?? 0);
        const shipMoving = ship.current?.paint(frame);
        const shipIn = easeSegment(t, K.shipIn) * (1 - easeSegment(t, K.shipOut));
        const toRow = easeSegment(t, K.toRow);
        const scale = lerp(
          geometry.grow * lerp(1, SHIP_WINDOW_SCALE, shipIn),
          (reelScale(reel.cursor) * REEL_IMAGE_HEIGHT) / WINDOW_HEIGHT,
          toRow
        );
        const dx = lerp(geometry.grow * lerp(0, SHIP_WINDOW_SHIFT, shipIn), projectRows[0][4], toRow);
        const { y, z, angle } = reel.firstRow;
        const translate = 'translate(' + dx.toFixed(1) + 'px,' + (y - 450).toFixed(1) + 'px)';
        const perspective = angle ? 'perspective(1000px) ' : '';
        const rotation = angle ? ' translateZ(' + z.toFixed(1) + 'px) rotateX(' + angle.toFixed(2) + 'deg)' : '';
        const distance = Math.abs(reel.cursor);
        const visible = toRow >= 1 ? 1 - segmentProgress(distance, 2.15, 2.9) : 1;
        opacity(panel, visible);
        // Hidden, the scene's two and a half thousand elements are skipped: nothing in it takes focus or the pointer
        // or is read out, as with inert, but switching inert restyled every one of them.
        style(panel, 'contentVisibility', visible <= 0.002 ? 'hidden' : 'visible');
        // Out of sight, the scene keeps what it last showed; the frame that brings it back writes the rest.
        const moving = rulerMoving || matchingMoving || shipMoving || stack?.active;
        if (visible <= 0.002) return moving ? 'active' : undefined;
        style(panel, 'transform', perspective + translate + rotation + ' scale(' + scale.toFixed(4) + ')');
        const crop = ((WINDOW_WIDTH - (REEL_IMAGE_WIDTH * WINDOW_HEIGHT) / REEL_IMAGE_HEIGHT) / 2) * toRow;
        style(
          panel,
          'clipPath',
          toRow > 0 ? 'inset(0px ' + crop.toFixed(1) + 'px round ' + lerp(14, 0, toRow).toFixed(1) + 'px)' : 'none'
        );
        style(
          panel,
          'filter',
          toRow >= 1 && distance > 0.01
            ? 'brightness(' +
                (1 - reelDim(distance)).toFixed(3) +
                ') blur(' +
                Math.max(0, (distance - 1.1) * 5).toFixed(2) +
                'px)'
            : 'none'
        );
        if (stack) {
          const glare =
            frame.pointer.on && stack.flattened === 1 && Math.abs(angle) < 0.01
              ? glarePosition(frame.pointer.stage, dx, y, scale, crop)
              : null;
          appWindow.current?.paint(frame, {
            stack,
            selectable: easeSegment(t, K.workIn) > 0.6 && distance < 2,
            centred: distance < 0.2,
            rowProgress: toRow,
            color: toRow >= 1 ? reel.color : 0,
            glare,
            shipFlash: Math.sin(Math.PI * segmentProgress(t, 7.33, 7.46))
          });
        }
        return moving ? 'active' : undefined;
      },
      interfaceElement: () => appWindow.current?.element() ?? null,
      prepare() {
        matching.current?.prepare();
        backend.current?.prepare();
      },
      focusTarget: () => summary.current
    }),
    []
  );

  return (
    <section className="cin-process" aria-labelledby="cinematic-process-heading">
      <div className="proc-summary">
        <h2 id="cinematic-process-heading" tabIndex={-1} ref={summary}>
          {accessibleProcess.heading}
        </h2>
        {accessibleProcess.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <Ruler ref={ruler} onSeek={onSeek} invalidate={invalidate} />
      <Backend
        ref={backend}
        sceneRef={scene}
        invalidate={invalidate}
        matching={<Matching ref={matching} invalidate={invalidate} />}>
        <Interface ref={appWindow} onSelect={onSelectFindafew} />
      </Backend>
      <Ship ref={ship} />
    </section>
  );
});
