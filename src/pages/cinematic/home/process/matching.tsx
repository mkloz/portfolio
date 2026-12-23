import './matching.css';

import type { PointerEvent } from 'react';
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { ParticipantPicker } from '@/components/common/participant-picker';
import { RollText } from '@/components/motion/roll-text';
import { matchingCopy } from '@/data/cinematic/home-copy';
import { matchingFormula } from '@/data/cinematic/home-process';
import { clamp, segmentProgress } from '@/lib/cinematic/easing';
import { MATCH_INITIAL_SEED, simulateMatch } from '@/lib/cinematic/matching/beam-search';
import { clientToStage, intoGrown } from '@/lib/cinematic/stage';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { attribute, content, opacity, required, resizeCanvas, setInert, style } from '../frame-dom';
import { createOdometer } from '../odometer';
import { MATCH_ZOOM_END, WINDOW_HEIGHT, WINDOW_LEFT, WINDOW_TOP, WINDOW_WIDTH } from './geometry';
import { drawMatchGrid, type GridPaint, hitPair, type PairHit } from './match-grid';

const REPLAY_DURATION = 1700;
const numberFormat = new Intl.NumberFormat('en-GB');

export interface MatchingHandle {
  paint(frame: HomeFrame<unknown>, cameraProgress: number): boolean;
  measure(density: number): void;
  /** Run the first search ahead of time, while the page is idle. */
  prepare(): void;
}

function cacheMatching(root: HTMLDivElement) {
  const canvas = required<HTMLCanvasElement>(root, 'canvas');
  return {
    canvas,
    context: canvas.getContext('2d'),
    pairs: createOdometer(required<HTMLElement>(root, '.pair-count')),
    group: createOdometer(required<HTMLElement>(root, '.group-count')),
    formula: required<HTMLDivElement>(root, '.proc-mformula'),
    result: required<HTMLDivElement>(root, '.proc-few'),
    resultText: required<HTMLDivElement>(root, '.proc-match-text'),
    announcement: required<HTMLDivElement>(root, '.proc-match-announcement'),
    picker: required<HTMLElement>(root, '.proc-person'),
    replay: required<HTMLButtonElement>(root, '.proc-again')
  };
}

export const Matching = forwardRef<MatchingHandle, { invalidate: () => void }>(function Matching({ invalidate }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheMatching> | null>(null);
  const state = useRef({
    keepReplayFocus: false,
    density: 1,
    progress: -1,
    seed: MATCH_INITIAL_SEED,
    anchor: 0,
    publishedSeed: null as number | null,
    simulation: null as ReturnType<typeof simulateMatch> | null,
    start: null as number | null,
    layout: null as GridPaint | null,
    hover: null as PairHit | null,
    dirty: true,
    geometry: null as StageGeometry | null
  });

  useLayoutEffect(() => {
    if (root.current) {
      dom.current = cacheMatching(root.current);
      root.current.inert = true;
    }
    return () => {
      dom.current = null;
    };
  }, []);

  const enterPair = (event: PointerEvent<HTMLDivElement>) => {
    const current = state.current;
    if (!current.geometry || !current.layout) return;
    const point = intoGrown(
      clientToStage(current.geometry, { x: event.clientX, y: event.clientY }),
      current.geometry.grow
    );
    const hover = hitPair({ x: point.x - WINDOW_LEFT, y: point.y - WINDOW_TOP }, current.layout);
    if (hover?.row === current.hover?.row && hover?.column === current.hover?.column) return;
    current.hover = hover;
    current.dirty = true;
    invalidate();
  };

  useImperativeHandle(
    ref,
    () => ({
      prepare() {
        state.current.simulation ??= simulateMatch(state.current.seed);
      },
      measure(density) {
        const view = dom.current;
        if (!view) return;
        resizeCanvas(view.canvas, WINDOW_WIDTH, WINDOW_HEIGHT, density);
        state.current.density = density;
        state.current.dirty = true;
      },
      paint(frame, cameraProgress) {
        const element = root.current;
        const view = dom.current;
        const current = state.current;
        if (!element || !view) return false;
        current.geometry = frame.geometry;
        // The panel shows only once the card has landed where the panel lies, so it never covers a card in motion.
        const visible = segmentProgress(cameraProgress, MATCH_ZOOM_END, 1);
        opacity(element, visible);
        setInert(element, visible <= 0.5);
        style(element, 'pointerEvents', visible > 0.5 ? 'auto' : 'none');
        if (visible === 0) {
          current.start = null;
          content(view.resultText, '');
          content(view.announcement, '');
          current.publishedSeed = null;
          current.keepReplayFocus = false;
          current.hover = null;
          current.dirty = true;
          return false;
        }
        let progress = segmentProgress(frame.t, ...HOME_TIMELINE.match);
        if (current.start !== null) {
          const replay = frame.reducedMotion ? 1 : clamp((frame.now - current.start) / REPLAY_DURATION);
          if (replay === 1) current.start = null;
          progress *= replay;
        }
        if (current.dirty || progress !== current.progress) {
          current.simulation ??= simulateMatch(current.seed, current.anchor);
          if (view.context) {
            current.layout = drawMatchGrid(view.context, current.density, current.simulation, progress, current.hover);
            view.pairs.set(numberFormat.format(current.layout.shown));
            view.group.set(String(current.layout.groupSize));
          }
          const formulaLength = Math.round(matchingFormula.length * segmentProgress(progress, 0.02, 0.3));
          content(view.formula, matchingFormula.slice(0, formulaLength));
          current.progress = progress;
          current.dirty = false;
        }
        const finalProgress = current.layout?.finalProgress ?? 0;
        const active = visible > 0.5 && finalProgress > 0.5 && current.start === null;
        const simulation = current.simulation;
        const completed = visible > 0.5 && progress >= 1 && current.start === null && simulation !== null;
        if (completed && simulation && current.publishedSeed !== current.seed) {
          const { matchedGroup, scores, participantCount } = simulation;
          const person = (id: number) => (id === current.anchor ? 'You' : `person ${id + 1}`);
          const pairs = matchedGroup.flatMap((member, index) =>
            matchedGroup
              .slice(index + 1)
              .map((other) => `${person(member)} and ${person(other)}: ${scores[member * participantCount + other]}`)
          );
          content(
            view.resultText,
            `Matched group: ${matchedGroup.map(person).join(', ')}. Pair scores: ${pairs.join('; ')}.`
          );
          content(view.announcement, 'Matching complete. Group and pair scores are available.');
          current.publishedSeed = current.seed;
        } else if (!completed) {
          current.publishedSeed = null;
          content(view.resultText, '');
          content(view.announcement, '');
        }
        opacity(view.result, finalProgress);
        opacity(view.picker, finalProgress);
        setInert(view.picker, !active);
        const retainFocus = visible > 0.5 && current.start !== null && current.keepReplayFocus;
        opacity(view.replay, retainFocus ? 1 : finalProgress);
        setInert(view.replay, !active && !retainFocus);
        attribute(view.replay, 'aria-disabled', String(!active));
        if (view.replay.tabIndex !== (active || retainFocus ? 0 : -1))
          view.replay.tabIndex = active || retainFocus ? 0 : -1;
        return current.start !== null;
      }
    }),
    []
  );

  return (
    <div
      className="proc-match"
      ref={root}
      onPointerMove={enterPair}
      onPointerLeave={() => {
        if (!state.current.hover) return;
        state.current.hover = null;
        state.current.dirty = true;
        invalidate();
      }}>
      <canvas aria-hidden="true" className="proc-mcanvas" />
      <div className="proc-match-text" />
      <div className="proc-match-announcement" role="status" />
      <div className="proc-mformula" aria-hidden="true" />
      <div className="proc-mnote">{matchingCopy.note}</div>
      <div className="mnum" style={{ top: 128 }}>
        <b className="pair-count">0</b>
        <span>{matchingCopy.pairs}</span>
      </div>
      <div className="mnum" style={{ top: 204 }}>
        <b>{matchingCopy.beamWidth}</b>
        <span>{matchingCopy.beamCaption}</span>
      </div>
      <div className="mnum" style={{ top: 280 }}>
        <b className="group-count">1</b>
        <span>{matchingCopy.groupCaption}</span>
      </div>
      <div className="proc-few">{matchingCopy.result}</div>
      <div className="proc-person">
        <ParticipantPicker
          onChange={(anchor) => {
            const current = state.current;
            current.anchor = anchor;
            current.simulation = simulateMatch(current.seed, anchor);
            current.publishedSeed = null;
            current.dirty = true;
            invalidate();
          }}
        />
      </div>
      <button
        className="proc-again"
        type="button"
        aria-label={matchingCopy.replay}
        tabIndex={-1}
        onBlur={() => {
          state.current.keepReplayFocus = false;
          invalidate();
        }}
        onClick={(event) => {
          if (event.currentTarget.inert || state.current.start !== null) return;
          const current = state.current;
          current.publishedSeed = null;
          if (dom.current) {
            content(dom.current.resultText, '');
            content(dom.current.announcement, '');
          }
          current.keepReplayFocus =
            document.activeElement === event.currentTarget && event.currentTarget.matches(':focus-visible');
          current.start = performance.now();
          current.seed += 1;
          current.simulation = simulateMatch(current.seed, current.anchor);
          current.dirty = true;
          invalidate();
        }}>
        <RollText text={matchingCopy.replay} hover />
      </button>
    </div>
  );
});
