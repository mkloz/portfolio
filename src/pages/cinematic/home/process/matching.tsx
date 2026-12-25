import './matching.css';

import type { KeyboardEvent, PointerEvent } from 'react';
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { ParticipantPicker } from '@/components/common/participant-picker';
import type { GlassBox } from '@/components/glass/glass-box';
import type { Hint } from '@/components/motion/cursor-words';
import { RollText } from '@/components/motion/roll-text';
import { matchingCopy } from '@/data/cinematic/home-copy';
import { matchingFormula } from '@/data/cinematic/home-process';
import { clamp, easeInOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { MATCH_INITIAL_SEED, simulateMatch, simulation } from '@/lib/cinematic/matching/beam-search';
import { inPieces, type Task } from '@/lib/cinematic/pieces';
import { clientToStage, intoGrown } from '@/lib/cinematic/stage';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';
import { content } from '@/lib/content';

import type { WordType } from '../bridge/skills-word';
import { attribute, opacity, required, resizeCanvas, setInert, style } from '../frame-dom';
import { createOdometer } from '../odometer';
import { MATCH_ZOOM_END, WINDOW_HEIGHT, WINDOW_LEFT, WINDOW_TOP, WINDOW_WIDTH } from './geometry';
import { type Button, drawGroupWord } from './group-word';
import { drawMatchGrid, GRID_FRAME, type GridPaint, hitPair, pairBox, type PairHit, stepPair } from './match-grid';
import { stageBox } from './stage-box';

/** Run again scores everyone afresh. Matching as someone else keeps the scores and only looks for the group. */
const WHOLE_RUN = { from: 0, duration: 1700 } as const;
const SEARCH_ONLY = { from: 0.46, duration: 1200 } as const;
/** Room for the glass round a pair, in window pixels. */
const PAIR_ROOM = 5;
/** Where the words beside the grid begin (matching.css). */
const BESIDE = 600;
/** A pair comes out of the grid in this many seconds, and goes back. */
const LIGHT_SECONDS = 0.14;
const STEPS: Record<string, readonly [down: number, across: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1]
};
const YOU_HINT: Hint = { key: 'you', words: "That's you" };
/** Of a pair, the one who is not matched already: the group of that one is looked for when the pair is pressed. */
const otherOf = ({ row, column }: PairHit, anchor: number) => (column === anchor ? row : column);
const numberFormat = new Intl.NumberFormat('en-GB');

export interface MatchingHandle {
  /** `turn` is how far the group has become the word of the next section, 0 to 1. */
  paint(frame: HomeFrame, cameraProgress: number, turn: number, word: WordType | null): boolean;
  measure(density: number): void;
  /** The pair under the pointer, for the pointer's glass. */
  outline(): GlassBox | null;
  /** What a press on it does, and what the pointer is told where that needs no word. */
  says(): string | null;
  hint(): Hint | null;
  /** Run the first search ahead of time, while the page is idle. */
  prepare(): Task;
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
    replay: required<HTMLButtonElement>(root, '.proc-again'),
    beside: required<HTMLDivElement>(root, '.proc-beside'),
    grid: required<HTMLDivElement>(root, '.proc-mgrid')
  };
}

export const Matching = forwardRef<MatchingHandle, { invalidate: () => void }>(function Matching({ invalidate }, ref) {
  const [anchor, setAnchor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheMatching> | null>(null);
  const state = useRef({
    density: 1,
    progress: -1,
    seed: MATCH_INITIAL_SEED,
    anchor: 0,
    publishedSeed: null as number | null,
    simulation: null as ReturnType<typeof simulateMatch> | null,
    /** A run in time, started by the visitor: when it began, and which part of the matching it plays. */
    run: null as { readonly at: number; readonly from: number; readonly duration: number } | null,
    layout: null as GridPaint | null,
    hover: null as PairHit | null,
    /** The arrow keys lit it: the pointer's glass is elsewhere. */
    byKeys: false,
    /** The pair lit in the grid, which stays while its light goes out, and how lit it is. */
    shownPair: null as PairHit | null,
    light: 0,
    /** How far the group had turned into the word when it was drawn last, and the button, which goes with it. */
    turn: 0,
    button: null as Button | null,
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

  const pointAt = (pair: PairHit | null, byKeys = false) => {
    const current = state.current;
    current.byKeys = byKeys;
    if (pair?.row === current.hover?.row && pair?.column === current.hover?.column) return;
    current.hover = pair;
    if (pair) current.shownPair = pair;
    current.dirty = true;
    invalidate();
  };
  const stepWithKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const { layout, hover, simulation, anchor } = state.current;
    if (event.key === 'Escape' && hover) pointAt(null);
    else if (event.key === 'Enter' && hover) matchAs(otherOf(hover, anchor));
    else {
      const step = STEPS[event.key];
      if (!step || !layout || !simulation || event.ctrlKey || event.metaKey || event.altKey) return;
      const pair = stepPair(hover, ...step, layout);
      pointAt(pair, true);
      const person = (id: number) => (id === anchor ? 'You' : `Person ${id + 1}`);
      const score = simulation.scores[pair.row * simulation.participantCount + pair.column];
      if (dom.current && pair.row !== pair.column)
        content(dom.current.announcement, `${person(pair.row)} and ${person(pair.column)}: ${score}`);
    }
    event.preventDefault();
  };

  /** Searches again, for the group of another person. */
  const matchAs = (person: number) => {
    const current = state.current;
    current.anchor = person;
    current.simulation = simulateMatch(current.seed, person);
    current.publishedSeed = null;
    current.hover = null;
    current.run = { at: performance.now(), ...SEARCH_ONLY };
    current.dirty = true;
    setAnchor(person);
    invalidate();
  };
  /** Scores everyone afresh. */
  const runAgain = () => {
    const current = state.current;
    if (current.run) return;
    current.publishedSeed = null;
    if (dom.current) {
      content(dom.current.resultText, '');
      content(dom.current.announcement, '');
    }
    current.hover = null;
    current.run = { at: performance.now(), ...WHOLE_RUN };
    current.seed += 1;
    current.simulation = simulateMatch(current.seed, current.anchor);
    current.dirty = true;
    invalidate();
  };
  const pressPair = () => {
    const { hover, byKeys } = state.current;
    if (!hover || byKeys) return;
    const person = otherOf(hover, state.current.anchor);
    if (person === state.current.anchor) runAgain();
    else matchAs(person);
  };
  const enterPair = (event: PointerEvent<HTMLDivElement>) => {
    const current = state.current;
    if (!current.geometry || !current.layout) return;
    const point = intoGrown(
      clientToStage(current.geometry, { x: event.clientX, y: event.clientY }),
      current.geometry.grow
    );
    const hover = hitPair({ x: point.x - WINDOW_LEFT, y: point.y - WINDOW_TOP }, current.layout);
    pointAt(hover);
  };

  useImperativeHandle(
    ref,
    () => ({
      prepare: () =>
        inPieces(
          simulation(state.current.seed),
          (made) => (state.current.simulation = made),
          () => !state.current.simulation
        ),
      outline() {
        const { hover, byKeys, layout, geometry } = state.current;
        if (!hover || byKeys || !layout || !geometry) return null;
        const { x, y, side, radius } = pairBox(hover, layout);
        return stageBox(
          geometry,
          { x: WINDOW_LEFT + x, y: WINDOW_TOP + y, width: side, height: side },
          radius,
          PAIR_ROOM
        );
      },
      says() {
        const { hover, byKeys, anchor } = state.current;
        const person = hover && !byKeys ? otherOf(hover, anchor) : anchor;
        return person === anchor ? null : `Match as ${person + 1}`;
      },
      hint() {
        const { hover, byKeys, anchor } = state.current;
        return hover && !byKeys && otherOf(hover, anchor) === anchor ? YOU_HINT : null;
      },
      measure(density) {
        const current = state.current;
        current.density = density;
        current.dirty = true;
        const replay = dom.current?.replay;
        if (!replay) return;
        const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = replay;
        current.button = { x, y, width, height, label: matchingCopy.replay };
      },
      paint(frame, cameraProgress, turn, word) {
        const element = root.current;
        const view = dom.current;
        const current = state.current;
        if (!element || !view) return false;
        current.geometry = frame.geometry;
        // The panel shows only once the card has landed where the panel lies, so it never covers a card in motion.
        const visible = segmentProgress(cameraProgress, MATCH_ZOOM_END, 1);
        opacity(element, visible);
        const turning = visible > 0 && turn > 0 && word !== null;
        const inHand = visible > 0.5 && !turning;
        setInert(element, !inHand);
        style(element, 'pointerEvents', inHand ? 'auto' : 'none');
        if (visible === 0) {
          // Out of sight the grid gives its pixels back; it is drawn anew on the way in.
          if (view.canvas.width) view.canvas.width = 0;
          current.run = null;
          content(view.resultText, '');
          content(view.announcement, '');
          current.publishedSeed = null;
          current.hover = current.shownPair = null;
          current.light = 0;
          current.dirty = true;
          return false;
        }
        if (turning !== current.turn > 0) {
          style(view.replay, 'visibility', turning ? 'hidden' : 'visible');
          current.dirty = true;
        }
        if (turning) {
          // Its search is over, whatever it was, and nothing in it is pointed at any more.
          current.run = current.hover = current.shownPair = null;
          current.light = 0;
          current.simulation ??= simulateMatch(current.seed, current.anchor);
          if (view.context && current.button && (current.dirty || turn !== current.turn)) {
            resizeCanvas(view.canvas, WINDOW_WIDTH, WINDOW_HEIGHT, current.density);
            const { simulation, button, density } = current;
            const reach = drawGroupWord(view.context, density, simulation, turn, word, frame.geometry.grow, button);
            // The words beside it go as the last column comes over them, and the one under it sinks out of its line.
            const edge = lerp(reach, WINDOW_WIDTH, segmentProgress(turn, 0.14, 0.42)) - BESIDE;
            style(view.beside, 'clipPath', `inset(0px 0px 0px ${Math.max(0, edge).toFixed(1)}px)`);
            const sunk = easeInOutCubic(segmentProgress(turn, 0, 0.16)) * 110;
            style(view.result, 'transform', `translateY(${sunk.toFixed(1)}%)`);
            style(view.result, 'clipPath', `inset(0px 0px ${sunk.toFixed(1)}%)`);
          }
          current.turn = turn;
          current.dirty = false;
          return false;
        }
        if (current.turn) {
          current.turn = 0;
          style(view.beside, 'clipPath', 'none');
          style(view.result, 'transform', 'none');
          style(view.result, 'clipPath', 'none');
        }
        let progress = segmentProgress(frame.t, ...HOME_TIMELINE.match);
        const { run } = current;
        if (run) {
          const played = frame.reducedMotion ? 1 : clamp((frame.now - run.at) / run.duration);
          if (played === 1) current.run = null;
          progress = Math.min(progress, lerp(run.from, 1, played));
        }
        const goal = current.hover ? 1 : 0;
        const lighting = current.light !== goal;
        if (lighting) {
          const step = frame.reducedMotion ? 1 : frame.dt / LIGHT_SECONDS;
          current.light = clamp(current.light + (goal ? step : -step));
          current.dirty = true;
        }
        if (current.dirty || progress !== current.progress) {
          current.simulation ??= simulateMatch(current.seed, current.anchor);
          if (view.context) {
            resizeCanvas(view.canvas, WINDOW_WIDTH, WINDOW_HEIGHT, current.density);
            current.layout = drawMatchGrid(
              view.context,
              current.density,
              current.simulation,
              progress,
              current.shownPair,
              current.light
            );
            view.pairs.set(numberFormat.format(current.layout.shown));
            view.group.set(String(current.layout.groupSize));
          }
          const formulaLength = Math.round(matchingFormula.length * segmentProgress(progress, 0.02, 0.3));
          content(view.formula, matchingFormula.slice(0, formulaLength));
          current.progress = progress;
          current.dirty = false;
        }
        const finalProgress = current.layout?.finalProgress ?? 0;
        const running = current.run !== null;
        const active = visible > 0.5 && finalProgress > 0.5 && !running;
        const simulation = current.simulation;
        const completed = visible > 0.5 && progress >= 1 && !running && simulation !== null;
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
        // With a pair lit, the pair is where the keyboard is; before, the grid itself shows it.
        view.grid.classList.toggle('is-lit', current.hover !== null);
        opacity(view.result, finalProgress);
        // The controls stay where they are through a run: the button is held down until the run lets it go, and the
        // picker waits, except while it is the picker's own choice that is being run.
        const choosing = run?.from === SEARCH_ONLY.from;
        opacity(view.picker, running ? (choosing ? 1 : 0.5) : finalProgress);
        setInert(view.picker, !active && !(choosing && visible > 0.5));
        opacity(view.replay, running ? 1 : finalProgress);
        setInert(view.replay, !active && !(running && visible > 0.5));
        attribute(view.replay, 'aria-disabled', String(!active));
        view.replay.classList.toggle('is-held', running && !choosing);
        return running || lighting;
      }
    }),
    []
  );

  return (
    <div className="proc-match" ref={root} onPointerMove={enterPair} onPointerLeave={() => pointAt(null)}>
      <canvas aria-hidden="true" className="proc-mcanvas" />
      <div
        className="proc-mgrid"
        role="application"
        aria-label="Pair scores: arrow keys move from pair to pair, Enter matches as that person"
        tabIndex={0}
        style={{ ...GRID_FRAME, height: GRID_FRAME.width }}
        onKeyDown={stepWithKeys}
        onBlur={() => pointAt(null)}
        onClick={pressPair}
      />
      <div className="proc-match-text cin-sr" />
      <div className="proc-match-announcement cin-sr" role="status" />
      <div className="proc-beside">
        <div className="proc-mformula" aria-hidden="true" />
        <div className="proc-mnote">{matchingCopy.note}</div>
        <div className="mnum" style={{ top: 122 }}>
          <b className="pair-count">0</b>
          <span>{matchingCopy.pairs}</span>
        </div>
        <div className="mnum" style={{ top: 226 }}>
          <b>{matchingCopy.beamWidth}</b>
          <span>{matchingCopy.beamCaption}</span>
        </div>
        <div className="mnum" style={{ top: 330 }}>
          <b className="group-count">1</b>
          <span>{matchingCopy.groupCaption}</span>
        </div>
        <div className="proc-person">
          <ParticipantPicker selected={anchor} onChange={matchAs} />
        </div>
      </div>
      <div className="proc-few">{matchingCopy.result}</div>
      <button className="proc-again" type="button" aria-label={matchingCopy.replay} onClick={runAgain}>
        <RollText text={matchingCopy.replay} hover />
      </button>
    </div>
  );
});
