import './process.css';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import type { GlassBox } from '@/components/glass/glass-box';
import type { Hint } from '@/components/motion/cursor-words';
import { lookAgain } from '@/components/motion/look-again';
import type { Pile } from '@/components/space/pile';
import { accessibleProcess } from '@/data/cinematic/home-copy';
import { easeSegment, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { Task } from '@/lib/cinematic/pieces';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { beatAt, type Parts, unitsAt } from '@/lib/cinematic/score';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point, StageGeometry } from '@/lib/cinematic/types';

import type { WordType } from '../bridge/skills-word';
import { GIVES_WAY } from '../bridge/strips';
import { LAYERS_T } from '../chapters';
import { all, attribute, layOutAhead, opacity, setInert, style } from '../frame-dom';
import { hangPictures } from '../space/around';
import { Backend, type BackendHandle } from './backend';
import { WINDOW_WIDTH } from './geometry';
import { Interface, type InterfaceHandle } from './interface';
import { Matching, type MatchingHandle } from './matching';
import { Ship, ShipBehind, type ShipHandle } from './ship';
import { ALL_TESTS } from './test-counts';
import { createTour, type Layer } from './tours';

/** What the score has it do besides: how its sheets stand, and where the app comes from. */
interface ProcessScore {
  readonly parts: Parts;
  readonly stack: HomeFrame;
  readonly from?: { readonly x: number; readonly y: number; readonly width: number };
  /** The word that the matching's group turns into. */
  readonly word: WordType | null;
}

export interface ProcessHandle {
  /** Follow the window; `faces` once the film's fonts are there, which is all that moves the app's own words. */
  measure(geometry: StageGeometry, faces: boolean): void;
  /** Called by the home scheduler alongside the other stage participants. */
  paint(frame: HomeFrame, pile: Pile, score: ProcessScore): FrameDemand;
  /** The shape of what is drawn under the pointer: a part of the stack, or a pair of the matching. */
  outline(): GlassBox | null;
  /** A word about the drawn thing under the pointer. */
  /** What a press does there, where that has a word of its own. */
  says(): string | null;
  hint(x: number, y: number): Hint | null;
  /** Where keyboard focus lands when someone jumps to the section. */
  focusTarget(): HTMLElement | null;
  /** Play a layer of the build, once its stack stands there; `sought` goes to what is hidden in it (tours.ts). */
  play(layer: Layer, sought?: boolean): void;
  /** The layer that plays, and how far it has got, 0 to 1. */
  playing(): { readonly layer: Layer; readonly played: number } | null;
  /** The work the section would otherwise do on its first frame, a piece for each idle moment. */
  prepare(): readonly Task[];
}

interface ProcessProps {
  readonly invalidate: () => void;
  /** The film is to go to where the layers stand. */
  readonly onLayers: () => void;
  /** The live app was pressed. The list of projects has the equivalent native link. */
  readonly onSelectFindafew?: () => void;
}

/** The film has come to where the layers stand when it is this near, in thousand pixels. A visitor who has gone
 * elsewhere by then does not want one of them played any more. */
const THERE = 0.002;
const GIVES_UP_MS = 2500;
/** So far has the pointer to go, in stage units, to be on its way. */
const MOVES = 5;
const SHIP_WINDOW_SCALE = 0.42;
const SHIP_WINDOW_SHIFT = 462;
/** While it ships, the build hangs beside the pipeline as the hero's pictures do, turned a little to the viewer. In
 * degrees; it swings flat as it goes live. */
const SHIP_WINDOW_TURN = { pitch: 7, yaw: -19, roll: 3.5 } as const;
/** How far the pipeline and the window beside it give to the pointer, in degrees. */
const PIPELINE_GIVES = [1.6, 2.6] as const;
const WINDOW_GIVES = [4, 7] as const;

export const Process = forwardRef<ProcessHandle, ProcessProps>(function Process(
  { invalidate, onLayers, onSelectFindafew },
  ref
) {
  const backend = useRef<BackendHandle>(null);
  const matching = useRef<MatchingHandle>(null);
  const appWindow = useRef<InterfaceHandle>(null);
  const ship = useRef<ShipHandle>(null);
  const scene = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const section = useRef<HTMLElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  const pipeline = useRef<HTMLElement[]>([]);
  const back = useRef<HTMLButtonElement>(null);
  const [tour] = useState(createTour);
  /** Where the pointer is on the stage, and where it was when a layer was pressed, until it leaves that place. */
  const at = useRef<Point>({ x: 0, y: 0 });
  const rests = useRef<Point | null>(null);
  /** Where the film stands for the stack and for the app on it, for a layer to start from. */
  const stands = useRef({ stack: 0, app: 0, units: 0 });
  /** A layer that was asked for from elsewhere, until the film is there. */
  const asked = useRef<{
    readonly layer: Layer;
    readonly sought: boolean;
    readonly at: number;
    /** It was pressed on the stack itself, so the film is there. */
    readonly here?: boolean;
  } | null>(null);
  const play = (layer: Layer, here: boolean) => {
    if (!here && tour.layer === null) {
      // The camera is on its way in already: it comes back out first.
      asked.current = { layer, sought: false, at: performance.now() };
      onLayers();
    } else if (tour.layer !== null) {
      // Another one plays: this one waits until that has put the stack back.
      asked.current = { layer, sought: false, at: performance.now(), here: true };
      tour.leave();
    } else tour.start(layer, stands.current, stands.current.units);
    rests.current = at.current;
    invalidate();
  };
  const leave = useCallback(() => {
    tour.leave();
    invalidate();
  }, [tour, invalidate]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && tour.layer !== null) leave();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [tour, leave]);
  useLayoutEffect(() => {
    pipeline.current = Array.from(section.current?.querySelectorAll<HTMLElement>('.proc-ship') ?? []);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      measure(geometry, faces) {
        const density = Math.max(1, geometry.scale * geometry.grow * geometry.viewport.dpr);
        matching.current?.measure(density);
        if (faces) appWindow.current?.forget();
      },
      paint(film, pile, { parts: scored, stack: standing, from, word }) {
        const panel = scene.current;
        if (!panel) return;
        // A layer that was pressed plays by its own clocks.
        stands.current = { stack: standing.t, app: film.t, units: film.targetUnits };
        if (asked.current && tour.layer === null && film.scrollUnits === film.targetUnits) {
          const { layer, sought, at, here } = asked.current;
          const there = here || Math.abs(film.scrollUnits - unitsAt(LAYERS_T)) < THERE;
          if (there) tour.start(layer, stands.current, film.targetUnits, sought);
          if (there || film.now - at > GIVES_UP_MS) asked.current = null;
        }
        const played = tour.step(film.dt, stands.current, film.targetUnits);
        // The pointer rests where the layer was pressed, on whatever comes there: it asks for nothing until it moves.
        const { x, y } = film.pointer.stage;
        if (rests.current && (Math.hypot(x - rests.current.x, y - rests.current.y) > MOVES || !film.pointer.on))
          rests.current = null;
        const pointer = rests.current ? { ...film.pointer, on: false } : film.pointer;
        const frame = { ...film, pointer, ...(played && { t: played.app }) };
        const sheets = {
          ...standing,
          pointer,
          ...(played && { t: played.stack })
        };
        const parts = played ? { ...scored, app: played.app } : scored;
        const leaves = !!played && !tour.leaving;
        at.current = { x, y };
        if (section.current) {
          attribute(section.current, 'data-playing', played ? (tour.holds ? 'holds' : 'true') : 'false');
          attribute(section.current, 'data-rests', String(!!rests.current));
        }
        // What was under the pointer goes from there.
        if (played) lookAgain();
        if (back.current) {
          opacity(back.current, leaves ? 1 : 0);
          if (leaves) back.current.style.setProperty('--played', tour.played.toFixed(3));
          setInert(back.current, !leaves);
        }
        const { t, geometry, reducedMotion } = frame;
        const stack = backend.current?.paint(sheets, pile, parts, played && { ...played, leaving: tour.leaving });
        const matchingMoving = matching.current?.paint(sheets, stack?.matching ?? 0, parts.turns, word);
        const shipMoving = ship.current?.paint(frame, pile);
        const shipIn = easeSegment(t, K.shipIn) * (1 - easeSegment(t, K.shipOut));
        const around = segmentProgress(sheets.t, 5.25, 5.43) * segmentProgress(parts.arrive, 0.6, 1);
        // The app's own pictures hang round its window while it is built, and again, lit up, once it is live.
        hangPictures(
          pile,
          frame,
          around *
            (segmentProgress(t, K.flat[1] - 0.08, K.flat[1] + 0.1) * (1 - segmentProgress(t, 6.4, 6.6)) +
              segmentProgress(t, 7.6, 7.62)),
          (frame.scrollUnits - beatAt('stands')) * 0.7,
          segmentProgress(t, ...K.sweep)
        );
        // The tests that let it out stay on as specks in the dark.
        if (t >= K.panelOut[0]) pile.specks = { count: ALL_TESTS, shown: around };
        // It comes forward out of the strip, where its picture has come to lie as it does.
        const come = smoothstep(segmentProgress(parts.arrive, GIVES_WAY, 1));
        const coming = parts.arrive > 0 && parts.arrive < 1 && from ? from : null;
        const scale =
          (coming ? Math.exp(lerp(Math.log(coming.width / WINDOW_WIDTH / geometry.grow), 0, come)) : 1) *
          geometry.grow *
          lerp(1, SHIP_WINDOW_SCALE, shipIn);
        const dx = (coming ? (coming.x - 720) * (1 - come) : 0) + geometry.grow * lerp(0, SHIP_WINDOW_SHIFT, shipIn);
        const dy = coming ? (coming.y - 450) * (1 - come) : 0;
        const lookX = reducedMotion ? 0 : pointer.smoothed.x;
        const lookY = reducedMotion ? 0 : pointer.smoothed.y;
        const turned = shipIn > 0;
        const rotation = turned
          ? ` rotateX(${((SHIP_WINDOW_TURN.pitch - lookY * WINDOW_GIVES[0]) * shipIn).toFixed(2)}deg)` +
            ` rotateY(${((SHIP_WINDOW_TURN.yaw + lookX * WINDOW_GIVES[1]) * shipIn).toFixed(2)}deg)` +
            ` rotate(${(SHIP_WINDOW_TURN.roll * shipIn).toFixed(2)}deg)`
          : '';
        const visible = parts.arrive >= GIVES_WAY && parts.turns < 1 ? 1 : 0;
        // Hidden, the scene's two and a half thousand elements are skipped: nothing in it takes focus or the pointer
        // or is read out, as with inert, but switching inert restyled every one of them.
        style(panel, 'contentVisibility', visible <= 0.002 ? 'hidden' : 'visible');
        // Out of sight, the scene keeps what it last showed; the frame that brings it back writes the rest.
        const moving = !!played || matchingMoving || shipMoving || stack?.active;
        if (visible <= 0.002) return moving ? 'active' : undefined;
        style(
          panel,
          'transform',
          `${turned ? 'perspective(1400px) ' : ''}translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)${rotation} scale(${scale.toFixed(4)})`
        );
        // The pipeline gives to the pointer a little.
        if (t > K.shipIn[0] && t < K.panelOut[1]) {
          const gives =
            `perspective(2400px) rotateX(${(-lookY * PIPELINE_GIVES[0] * shipIn).toFixed(2)}deg) ` +
            `rotateY(${(lookX * PIPELINE_GIVES[1] * shipIn).toFixed(2)}deg) scale(var(--grow))`;
          for (const side of pipeline.current) style(side, 'transform', gives);
        }
        if (stack) {
          appWindow.current?.paint(frame, {
            stack,
            opens: t >= K.live && parts.arrive === 1
          });
        }
        return moving ? 'active' : undefined;
      },
      outline: () => backend.current?.outline() ?? matching.current?.outline() ?? null,
      says: () => backend.current?.says() ?? matching.current?.says() ?? null,
      hint: (x, y) => backend.current?.hint(x, y) ?? matching.current?.hint() ?? null,
      prepare() {
        const panel = scene.current;
        if (!panel) return [];
        // Its pictures do not wait until they are seen.
        for (const image of all<HTMLImageElement>(panel, 'img')) image.loading = 'eager';
        return [
          ...layOutAhead(panel, all(panel, '.plane, .proc-match')),
          () => {
            // Hidden, it would be laid out anew for each thing that is read.
            const { contentVisibility } = panel.style;
            style(panel, 'contentVisibility', 'visible');
            appWindow.current?.measure();
            style(panel, 'contentVisibility', contentVisibility);
          },
          () => matching.current?.prepare(),
          ...(ship.current?.prepare() ?? [])
        ];
      },
      play(layer, sought = false) {
        asked.current = { layer, sought, at: performance.now() };
        tour.leave();
        invalidate();
      },
      playing: () => (tour.layer === null || tour.leaving ? null : { layer: tour.layer, played: tour.played }),
      focusTarget: () => summary.current
    }),
    [tour, invalidate]
  );

  return (
    <section ref={section} className="cin-process" aria-labelledby="cinematic-process-heading" translate="no">
      <div className="proc-summary cin-sr" translate="yes">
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
        onPlay={play}
        matching={<Matching ref={matching} invalidate={invalidate} />}>
        <Interface ref={appWindow} onSelect={onSelectFindafew} />
      </Backend>
      <Ship
        ref={ship}
        behind={behind}
        onAgain={(from) => {
          tour.again(from);
          invalidate();
        }}
      />
      <button type="button" className="proc-back" ref={back} inert onClick={leave}>
        <span data-glass="word">Back to the layers</span>
      </button>
    </section>
  );
});
