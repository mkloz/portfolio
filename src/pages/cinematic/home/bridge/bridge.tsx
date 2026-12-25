import './bridge.css';

import type { MouseEvent } from 'react';
import { forwardRef, Fragment, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { glassPath } from '@/components/glass/glass';
import { type GlassBox, type GlassShape } from '@/components/motion/cursor';
import { lookAgain } from '@/components/motion/look-again';
import { bridgeEnding, bridgeLines } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import {
  dampingFactor,
  easeInOutCubic,
  easeOutCubic,
  easeSegment,
  lerp,
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { whenIdle } from '../dom';
import { opacity, style } from '../frame-dom';
import { fitReel, REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH } from '../reel/geometry';
import { printDots } from './dots';
import { createKick, KICK_HINT } from './kick';
import { createSkillsWord, WORD } from './skills-word';
import { STRIP_HEIGHT, STRIP_TOPS, stripPath, STRIPS } from './strips';

// The bridge from the projects to the skills. As the reel rolls away, the last project's picture gathers into a drop,
// which falls to the middle. All the projects' pictures splash out of it, up and down into two strips that go on
// passing, and the paragraph comes between them with the rings. Then the strips part and its full stop jumps off to
// throw up the word of the skills, which stays behind the ribbons (skills-word.ts).
// The pictures pass as dots, and clear only inside the pointer's glass; they open their projects, and the full stop can be kicked (kick.ts).

/** When the word behind the ribbons has gone with them. */
const WORD_GONE = K.fall[0] + 0.4;
/** The words go one after another from the full stop, over this share of the time they have; each falls this far. */
const WORDS_SPREAD = 0.55;
const WORDS_FALL = 34;
/** How far a word that is pointed at comes up. */
const LIFTED = 5;
/** The words come with the rings, those in the middle first, from this far under their lines. */
const WORDS_RISE = 12;

/** The last project's picture where the reel leaves it, in stage units (its centre, and its size before the drum's
 * growth on a wide window), and its files. */
const LAST = projectRows.length - 1;
const CARD = { x: 720 + projectRows[LAST][4], y: 450, width: REEL_IMAGE_WIDTH, height: REEL_IMAGE_HEIGHT };
const LAST_PICTURE = cinematicImages.reel[(LAST - 1) * 2];
const LAST_COLOR = cinematicImages.reel[(LAST - 1) * 2 + 1];
/** Where the picture hangs as a drop before it falls to the middle, and how wide the drop is there. */
const HANG = { x: 720, y: 262 };
const DROP = 92;
/** And as it lands. */
const LANDS = 58;

/** Overshoots a little before it settles, like a splash. */
function easeOutBack(progress: number, over = 1.1) {
  const p = progress - 1;
  return 1 + (over + 1) * p * p * p + over * p * p;
}

/** A picture leaves the splash this small, turned by up to this much, and the ones that go farthest take longest: they
 * have all of the splash's time, and the nearest this share of it. */
const SPLASH_FROM = 0.05;
const SPLASH_TURN = 34;
const SPLASH_NEAR = 0.52;
/** It is printed in dots over the last of its way. */
const PRINTED = 0.72;
/** The drop is gone from under them by this share of the splash. */
const SPLAT = 0.16;

/** A pose of the drop in stage units: its centre, its box, its corners (top left, top right, bottom right, bottom
 * left), a turn and a stretch about its centre, and how soft the picture is. */
interface DropPose {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly corners: readonly [number, number, number, number];
  readonly turn: number;
  readonly stretch: readonly [number, number];
  readonly blur: number;
}

const round = (size: number) => [size, size, size, size] as const;
/** Turned an eighth, a box with three round corners and one square one is a drop with its point up. */
const tear = (size: number, point: number) => [size * (1 - point), size, size, size] as const;

/** The drop at time t: the last picture, `grown` times its base size, beads up as it rises, drips, falls and lands. */
function dropAt(t: number, grown: number): DropPose {
  const fall = segmentProgress(t, ...K.dropFall);
  const splat = segmentProgress(segmentProgress(t, ...K.bridgeSplash), 0, SPLAT);
  if (fall <= 0) {
    // The picture rises and draws in to a bead, rounding first, then hangs and draws out at the bottom as a drip does
    // before it lets go.
    const gather = segmentProgress(t, ...K.dropGather);
    const move = easeInOutCubic(gather);
    const mean = Math.exp(lerp(Math.log(grown * Math.sqrt(CARD.width * CARD.height)), Math.log(DROP), move));
    const ratio = Math.exp(lerp(Math.log(CARD.width / CARD.height), 0, easeOutCubic(segmentProgress(gather, 0, 0.7))));
    const width = mean * Math.sqrt(ratio);
    const height = mean / Math.sqrt(ratio);
    const radius = (Math.min(width, height) / 2) * easeOutCubic(segmentProgress(gather, 0, 0.55));
    const drip = easeInOutCubic(segmentProgress(gather, 0.75, 1));
    return {
      x: lerp(CARD.x, HANG.x, move),
      y: lerp(CARD.y, HANG.y, move) + DROP * 0.12 * drip,
      width,
      height,
      corners: drip > 0 ? tear(radius, drip) : round(radius),
      // A bead turns unseen; the turn only shows once the point forms.
      turn: gather >= 0.72 ? 45 : 0,
      stretch: [1 - 0.06 * drip, 1 + 0.18 * drip],
      blur: 5 * Math.sin(Math.PI * segmentProgress(gather, 0.1, 0.8))
    };
  }
  // It falls as things fall, faster and faster, drawn out along its way, smaller as it goes. Then it is flattened.
  const size = lerp(DROP, LANDS, fall);
  const flat = easeOutCubic(splat);
  return {
    x: HANG.x,
    y: lerp(HANG.y + DROP * 0.12, 450, fall * fall),
    width: size,
    height: size,
    corners: tear(size / 2, 1 - flat),
    turn: 45,
    stretch: [lerp(0.94 - 0.16 * fall, 2.6, flat), lerp(1.18 + 0.36 * fall, 0.3, flat)],
    blur: 0
  };
}

/** The rings the drop sends out as it lands: when each runs within the splash, the size it grows to and how bright it
 * starts. */
const RIPPLES = [
  { start: 0, end: 1, size: 1900, light: 0.42 },
  { start: 0.1, end: 0.95, size: 1180, light: 0.32 },
  { start: 0.2, end: 0.9, size: 620, light: 0.26 }
] as const;

export interface BridgeHandle {
  measure(): void;
  /** lastColor: how far the reel's last picture has turned to colour, which the drop starts from. */
  paint(frame: HomeFrame, lastColor?: number): boolean;
  /** The word of the paragraph under the pointer, for its glass. */
  outline(): GlassBox | null;
  /** Where the pointer's glass is, or null: the strips show their pictures through it. */
  showThrough(glass: GlassShape | null, geometry: StageGeometry): void;
}

function cacheBridge(root: HTMLDivElement) {
  const word = root.querySelector<HTMLElement>('.cin-skills-word');
  const statement = root.querySelector<HTMLElement>('.cin-bridge-statement');
  const ending = root.querySelector<HTMLElement>('.cin-bridge-ending');
  const stop = root.querySelector<HTMLElement>('.cin-bridge-stop');
  const across = root.querySelector<HTMLElement>('.cin-bridge-bar');
  const stage = root.querySelector<HTMLElement>('.cin-bridge-stage');
  const drop = root.querySelector<HTMLElement>('.cin-bridge-drop');
  const picture = root.querySelector<HTMLElement>('.cin-bridge-drop-picture');
  const color = root.querySelector<HTMLElement>('.cin-bridge-drop-color');
  const foot = root.querySelector<HTMLElement>('.cin-bridge-kick');
  const ripples = Array.from(root.querySelectorAll<HTMLElement>('.cin-bridge-ripple'));
  const films = Array.from(root.querySelectorAll<HTMLElement>('.cin-bridge-strip'));
  if (!word || !across || !stage || !drop || !picture || !color) return null;
  if (!statement || !ending || !stop || !foot) return null;
  if (films.length !== 2 || ripples.length !== RIPPLES.length) return null;
  const words = Array.from(statement.children).flatMap((line) =>
    Array.from(line.querySelectorAll<HTMLElement>('.cin-bridge-word'), (element) => ({
      element,
      /** When it comes, of the time the words have for it, and which way from the middle it is. */
      delay: 0,
      left: 0,
      right: 0,
      y: 0,
      /** When it goes, of the time the words have for it, 0 to `WORDS_SPREAD`. */
      leaves: 0,
      glow: 0,
      hover: 0,
      pushed: spring()
    }))
  );
  return {
    root,
    word: createSkillsWord(word),
    statement,
    words,
    readCount: words.length - ending.childElementCount,
    moving: false,
    outline: null as ReturnType<BridgeHandle['outline']>,
    stopLift: 0,
    stop,
    stopX: 0,
    stopY: 0,
    stopSize: 0,
    kick: createKick(foot, words),
    across,
    stage,
    drop,
    picture,
    color,
    ripples,
    films,
    /** Where each strip's left end is, in stage units. */
    filmAt: films.map(() => 0),
    /** And how far it has moved up or down, out of the way. */
    filmOff: films.map(() => 0),
    film: films.map((film) => Array.from(film.querySelectorAll('img'))),
    /** Whether the pictures are still on their way from the splash. */
    flying: true,
    frames: films.map((film, row) =>
      Array.from(film.querySelectorAll<HTMLElement>('.cin-bridge-picture'), (element, i) => ({
        element,
        dots: element.querySelector('canvas'),
        middle: STRIPS[row].frames[i].x + STRIPS[row].frames[i].width / 2,
        // No two next to each other turn alike.
        turn: SPLASH_TURN * Math.sin(i * 2.4 + row * 1.3)
      }))
    ),
    clear: films.map((film) => film.querySelector<HTMLElement>('.cin-bridge-clear'))
  };
}

type BridgeView = NonNullable<ReturnType<typeof cacheBridge>>;

/** The glass round a word: this much room at its ends, half the space to the next one, and this high. */
const WORD_ROOM = 7;
const WORD_HEIGHT = 58;
function glassOn(view: BridgeView, { pointer, geometry }: HomeFrame): BridgeView['outline'] {
  const { x, y } = pointer.stage;
  const word = view.words.find(
    ({ left, right, y: middle }) =>
      x > left - WORD_ROOM && x < right + WORD_ROOM && Math.abs(y - middle) < WORD_HEIGHT / 2
  );
  if (!word) return null;
  const { scale, clientRect } = geometry;
  return {
    x: clientRect.left + ((word.left + word.right) / 2) * scale,
    y: clientRect.top + (word.y - word.hover * LIFTED) * scale,
    width: (word.right - word.left + 2 * WORD_ROOM) * scale,
    height: WORD_HEIGHT * scale,
    radius: (WORD_HEIGHT / 2.6) * scale,
    angle: 0,
    kind: 'word'
  };
}

/** Return the full stop's brightness. It follows the last line in, but stays after the words fade. */
function paintStatement(view: BridgeView, { t, reducedMotion, pointer, dt }: HomeFrame) {
  const entering = reducedMotion && t >= K.bridgeTextIn[0] ? 1 : segmentProgress(t, ...K.bridgeTextIn);
  const leaving = segmentProgress(t, ...K.bridgeTextOut);
  const remaining = 1 - leaving;
  opacity(view.statement, entering > 0 && remaining > 0 ? 1 : 0);
  view.moving = false;
  view.stopLift = 0;
  if (!entering || !remaining) {
    for (const word of view.words) word.glow = word.hover = word.pushed.value = word.pushed.speed = 0;
    return entering;
  }

  // A soft leading edge spans a few words. The last three light up together after a short pause.
  const edge = 3;
  const progress = reducedMotion ? 1 : segmentProgress(t, ...K.bridgeRead);
  const head = lerp(edge, view.readCount + edge - 1, progress);
  const ending = reducedMotion ? 1 : easeSegment(t, K.bridgeEnding);
  const point = !reducedMotion && pointer?.on ? pointer.stage : null;
  let stopLight = 1;
  view.words.forEach((word, i) => {
    const arrival = smoothstep(segmentProgress(entering, word.delay, word.delay + 0.62));
    const read = i >= view.readCount ? ending : smoothstep(segmentProgress(head, i, i + edge));
    // Keep the whole word responsive, with a narrower reach across lines than along the baseline.
    let target = 0;
    if (point) {
      const dx = Math.max(word.left - point.x, 0, point.x - word.right);
      const distance = Math.hypot(dx, (word.y - point.y) * 2.2);
      target = 1 - smoothstep(segmentProgress(distance, 18, 125));
    }
    const next = lerp(word.hover, target, dampingFactor(dt, target > word.hover ? 22 : 16));
    word.hover = reducedMotion || Math.abs(next - target) < 0.002 ? target : next;
    const glow = lerp(word.glow, target, dampingFactor(dt, target > word.glow ? 22 : 8));
    word.glow = reducedMotion || Math.abs(glow - target) < 0.002 ? target : glow;
    view.moving ||= word.hover !== target || word.glow !== target;
    if (word.pushed.value || word.pushed.speed) {
      pull(word.pushed, 0, 34, 0.32, dt);
      if (!rested(word.pushed, 0, 0.05)) view.moving = true;
    }
    const hover = word.glow * remaining * arrival;
    const light = arrival * lerp(lerp(0.49, 1, read), 1, hover);
    const lift = word.hover * remaining * arrival * LIFTED;
    const coming = reducedMotion ? 0 : 1 - arrival;
    const goes = reducedMotion ? leaving : segmentProgress(leaving, word.leaves, word.leaves + 1 - WORDS_SPREAD);
    style(word.element, 'opacity', (light * (1 - goes)).toFixed(3));
    const down = word.pushed.value - lift + WORDS_FALL * goes * goes;
    const y = down + WORDS_RISE * coming;
    style(word.element, 'transform', y ? `translate(0px,${y.toFixed(2)}px)` : 'none');
    if (i === view.words.length - 1) {
      view.stopLift = lift - WORDS_RISE * coming;
      stopLight = light;
    }
  });
  return stopLight;
}

function words(line: string) {
  return line.split(' ').map((word, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      <span className="cin-bridge-word">{word}</span>
    </Fragment>
  ));
}

/** Place a bar of base size 100 by 100, centred on (x, y), turned and stretched to width by height. */
function bar(element: HTMLElement, x: number, y: number, angle: number, width: number, height: number) {
  style(
    element,
    'transform',
    `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg) scale(${(width / 100).toFixed(4)},${(height / 100).toFixed(4)})`
  );
}

const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

interface BridgeProps {
  readonly onOpenProject: (slug: string, image: HTMLImageElement | null) => void;
}

export const Bridge = forwardRef<BridgeHandle, BridgeProps>(function Bridge({ onOpenProject }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheBridge>>(null);
  const state = useRef({ transform: '', loading: false });

  useLayoutEffect(() => {
    if (root.current) dom.current = cacheBridge(root.current);
    return () => {
      dom.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    measure() {
      const view = dom.current;
      if (!view) return;
      // Measure untransformed stage positions only on layout and font changes.
      const { stop, statement } = view;
      for (const word of view.words) {
        word.left = word.element.offsetLeft;
        word.right = word.left + word.element.offsetWidth;
        word.y = word.element.offsetTop + word.element.offsetHeight / 2;
      }
      view.stopX = stop.offsetLeft + (stop.offsetWidth - statement.offsetWidth) / 2;
      view.stopY = stop.offsetTop + (stop.offsetHeight - statement.offsetHeight) / 2;
      view.stopSize = stop.offsetWidth;
      const [endX, endY] = [stop.offsetLeft, stop.offsetTop];
      const away = view.words.map(({ left, right, y }) => Math.hypot((left + right) / 2 - endX, (y - endY) * 2));
      const farthest = Math.max(...away, 1);
      view.words.forEach((word, i) => (word.leaves = (WORDS_SPREAD * away[i]) / farthest));
      const [midX, midY] = [statement.offsetWidth / 2, statement.offsetHeight / 2];
      const from = view.words.map(({ left, right, y }) => ({ x: (left + right) / 2 - midX, y: y - midY }));
      const reach = Math.max(...from.map(({ x, y }) => Math.hypot(x, y)), 1);
      view.words.forEach((word, i) => {
        word.delay = (0.38 * Math.hypot(from[i].x, from[i].y)) / reach;
      });
      view.kick.measure();
      view.word.measure();
    },
    paint(frame, lastColor = 0) {
      const { t, geometry, reducedMotion } = frame;
      const view = dom.current;
      if (!view) return false;
      const current = state.current;
      const visible = t >= K.dropGather[0] && t < WORD_GONE;
      opacity(view.root, visible ? 1 : 0);
      // The strips' pictures load once the reel is on screen, not with the page.
      if (!current.loading && t >= K.workIn[0]) {
        current.loading = true;
        for (const picture of view.film.flat()) {
          picture.src = picture.dataset.src ?? '';
          const dots = picture.parentElement?.querySelector('canvas');
          if (!dots) continue;
          const { width, height } = picture;
          // One picture to an idle moment: together they would hold up the reel.
          void picture.decode().then(
            () => whenIdle([() => printDots(dots, picture, width * geometry.scale, height * geometry.scale)], 0),
            () => undefined
          );
        }
      }

      const splash = segmentProgress(t, ...K.bridgeSplash);
      const splashed = splash > 0;
      if (!visible || !splashed) view.kick.rest();
      if (!visible) return false;

      const { scale, clientRect, viewport } = geometry;
      if (geometry.transform !== current.transform) {
        current.transform = geometry.transform;
        style(view.stage, 'transform', geometry.transform);
      }
      const x = clientRect.left + 720 * scale;
      const y = clientRect.top + 450 * scale;

      let stopLight = paintStatement(view, frame);
      // Only while the paragraph stands whole.
      const stands = t >= K.bridgeTextIn[1] && t < K.bridgeTextOut[0] && frame.pointer.on && !reducedMotion;
      view.outline = stands ? glassOn(view, frame) : null;
      let moving = view.moving;
      opacity(view.drop, reducedMotion && splashed ? 0 : 1 - segmentProgress(splash, SPLAT * 0.4, SPLAT));
      RIPPLES.forEach(({ start, end, size, light }, i) => {
        const ring = reducedMotion ? 0 : segmentProgress(splash, start, end);
        const ripple = view.ripples[i];
        opacity(ripple, ring > 0 && ring < 1 ? light * (1 - ring) : 0);
        if (ring <= 0 || ring >= 1) return;
        const across = lerp(LANDS, size, easeOutCubic(ring)) * scale;
        style(ripple, 'transform', `translate(${(x - across / 2).toFixed(1)}px,${(y - across / 2).toFixed(1)}px)`);
        style(ripple, 'width', `${across.toFixed(1)}px`);
        style(ripple, 'height', `${across.toFixed(1)}px`);
      });
      if (splash < SPLAT) {
        const drop = dropAt(t, fitReel(geometry));
        const width = drop.width * scale;
        const height = drop.height * scale;
        const left = clientRect.left + drop.x * scale;
        const top = clientRect.top + drop.y * scale;
        style(
          view.drop,
          'transform',
          `translate(${(left - width / 2).toFixed(1)}px,${(top - height / 2).toFixed(1)}px) scale(${drop.stretch[0].toFixed(3)},${drop.stretch[1].toFixed(3)}) rotate(${drop.turn}deg)`
        );
        style(view.drop, 'width', `${width.toFixed(1)}px`);
        style(view.drop, 'height', `${height.toFixed(1)}px`);
        style(view.drop, 'borderRadius', drop.corners.map((corner) => `${(corner * scale).toFixed(1)}px`).join(' '));
        // The drop turns, and the picture in it stays upright.
        style(view.picture, 'transform', drop.turn ? `rotate(${-drop.turn}deg) scale(1.42)` : 'none');
        style(view.picture, 'filter', drop.blur > 0.05 ? `blur(${(drop.blur * scale).toFixed(2)}px)` : 'none');
        style(view.color, 'opacity', lastColor.toFixed(3));
        view.drop.style.setProperty(
          '--rim',
          segmentProgress(t, lerp(...K.dropGather, 0.35), K.dropGather[1]).toFixed(3)
        );
      }
      if (!splashed) {
        // Not there yet, for the pointer either.
        for (const film of view.films) opacity(film, 0);
        opacity(view.across, stopLight);
        return false;
      }

      const { kick } = view;
      const home = { x: 720 + view.stopX, y: 450 + view.stopY - view.stopLift };
      if (kick.step(frame, home)) {
        moving = true;
        // The pointer's glass goes along with it, or lets it go.
        lookAgain();
        stopLight = lerp(stopLight, 1, kick.ball.at.size);
      }
      const jumped = t >= K.bridgeWord[0];
      const { size: grownStop, x: wayX, y: wayY } = kick.ball.at;
      const stop = view.word.paint(
        t,
        { x: home.x, y: home.y + view.stopSize / 2, size: view.stopSize },
        reducedMotion ? 0 : frame.pointer.smoothed.x
      );
      opacity(view.across, jumped ? stop.light : stopLight);
      if (jumped) {
        bar(
          view.across,
          clientRect.left + stop.x * scale,
          clientRect.top + stop.y * scale,
          stop.angle,
          stop.width * scale,
          stop.height * scale
        );
      } else if (stopLight > 0) {
        const leash = kick.leash(t);
        const [dx, dy] = [(home.x + wayX * leash - 720) * scale, (home.y + wayY * leash - 450) * scale];
        // Read to its end, the sentence has it swell once; before it jumps it goes flat.
        const pulse = reducedMotion
          ? 0
          : Math.sin(Math.PI * segmentProgress(t, K.bridgeEnding[1] + 0.025, K.bridgeWord[0])) ** 2;
        const size = view.stopSize * (1 + 0.35 * pulse) * (1 + 0.45 * grownStop) * scale;
        kick.place(x + dx, y + dy);
        if (kick.ball.loose()) {
          const { angle, long, thin } = kick.ball.shape();
          bar(view.across, x + dx, y + dy, (angle * 180) / Math.PI, size * long, size * thin);
        } else bar(view.across, x + dx, y + dy, 0, size, size);
      }

      // The projects pass above and below the paragraph: right to left below, left to right above. Each
      // strip spans the screen from side to side throughout, sliding as far as the screen's width leaves room.
      const passing = segmentProgress(t, ...K.bridgeStrip);
      const part = reducedMotion ? 0 : easeSegment(t, K.bridgePart);
      const shown = t < K.bridgePart[1] ? 1 : 0;
      const flying = splash < 1 && !reducedMotion;
      const left = -clientRect.left / scale;
      const right = (viewport.width - clientRect.left) / scale;
      view.films.forEach((film, i) => {
        opacity(film, shown);
        if (shown <= 0) return;
        const [start, end] = stripPath(STRIPS[i].width, left, right);
        const at = i === 0 ? lerp(end, start, passing) : lerp(start, end, passing);
        // They part to make room for the word: the upper one goes up and the lower one down.
        const off = (i === 0 ? -1 : 1) * part * (STRIP_TOPS[0] + STRIP_HEIGHT + 20);
        view.filmAt[i] = at;
        view.filmOff[i] = off;
        style(film, 'transform', `translate(${at.toFixed(1)}px,${off.toFixed(1)}px)`);
        if (!flying && !view.flying) return;
        const down = 450 - STRIP_TOPS[i] - STRIP_HEIGHT / 2;
        const farthest = Math.max(720 - left, right - 720);
        for (const { element, dots, middle, turn } of view.frames[i]) {
          const across = 720 - at - middle;
          const far = Math.min(1, Math.abs(across) / farthest);
          const way = flying ? segmentProgress(splash, 0, lerp(SPLASH_NEAR, 1, far)) : 1;
          const out = easeOutBack(way);
          const from = 1 - out;
          style(
            element,
            'transform',
            way === 1
              ? 'none'
              : `translate(${(across * from).toFixed(1)}px,${(down * from).toFixed(1)}px) rotate(${(turn * from).toFixed(2)}deg) scale(${lerp(SPLASH_FROM, 1, easeOutCubic(way)).toFixed(4)})`
          );
          if (dots) style(dots, 'opacity', smoothstep(segmentProgress(way, PRINTED, 1)).toFixed(3));
        }
      });
      view.flying = flying;
      return moving;
    },
    outline: () => dom.current?.outline ?? null,
    showThrough(glass, { scale, clientRect }) {
      dom.current?.clear.forEach((clear, i) => {
        if (!clear || !dom.current) return;
        const x = glass ? (glass.x - clientRect.left) / scale - dom.current.filmAt[i] : 0;
        const y = glass ? (glass.y - clientRect.top) / scale - STRIP_TOPS[i] - dom.current.filmOff[i] : -Infinity;
        const [width, height] = [(glass?.width ?? 0) / scale / 2, (glass?.height ?? 0) / scale / 2];
        const reach = Math.max(width, height);
        const near = !!glass && y + reach > 0 && y - reach < STRIP_HEIGHT;
        style(clear, 'visibility', near ? 'visible' : 'hidden');
        if (!near) return;
        const radius = glass.radius < 0 ? -1 : glass.radius / scale;
        style(clear, 'clipPath', glassPath(x, y, width, height, radius, glass.angle));
      });
    }
  }));

  return (
    <div ref={root} className="cin-bridge" aria-hidden="true">
      <div className="cin-bridge-stage">
        <div className="cin-skills-word">
          {Array.from(WORD, (letter, i) => (
            <span key={i}>{letter}</span>
          ))}
        </div>
        {STRIPS.map(({ frames }, row) => (
          <div className="cin-bridge-strip" key={row} style={{ top: STRIP_TOPS[row], height: STRIP_HEIGHT }}>
            {/* Each picture opens its project, as the reel's links do. They stay out of the keyboard's way: the reel
                has the same links in order, and these only pass by. */}
            {frames.map(({ project, src, width }) => (
              <a
                key={src}
                className="cin-bridge-picture"
                href={`/projects/${project}`}
                tabIndex={-1}
                data-cursor="Open"
                onClick={(event) => {
                  if (plainClick(event)) {
                    event.preventDefault();
                    onOpenProject(project, event.currentTarget.querySelector('img'));
                  }
                }}>
                <img data-src={src} alt="" width={width} height={STRIP_HEIGHT} decoding="async" />
                <canvas />
              </a>
            ))}
            {/* The pictures themselves, seen only where the pointer's glass is. */}
            <div className="cin-bridge-clear">
              {frames.map(({ src, width }) => (
                <img key={src} data-src={src} alt="" width={width} height={STRIP_HEIGHT} decoding="async" />
              ))}
            </div>
          </div>
        ))}
        <p className="cin-bridge-statement">
          {bridgeLines.map((line) => (
            <span key={line}>
              {line.endsWith(bridgeEnding) ? (
                <>
                  {words(line.slice(0, -bridgeEnding.length - 1))}{' '}
                  <strong>
                    <span className="cin-bridge-ending">{words(bridgeEnding.slice(0, -1))}</span>
                    <span className="cin-bridge-stop">.</span>
                  </strong>
                </>
              ) : (
                words(line)
              )}
            </span>
          ))}
        </p>
      </div>
      {RIPPLES.map((_, i) => (
        <i className="cin-bridge-ripple" key={i} />
      ))}
      <div className="cin-bridge-drop">
        <div className="cin-bridge-drop-picture">
          <img src={LAST_PICTURE.src} alt="" decoding="async" />
          <img className="cin-bridge-drop-color" src={LAST_COLOR.src} alt="" decoding="async" />
        </div>
      </div>
      <i className="cin-bridge-bar" />
      <div
        className="cin-bridge-kick"
        data-hint={KICK_HINT}
        data-secret="stop"
        data-hover=""
        data-glass="shape"
        onPointerDown={({ button, clientX, clientY }) => {
          if (button === 0) dom.current?.kick.click(clientX, clientY);
        }}
      />
    </div>
  );
});
