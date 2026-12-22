import './bridge.css';

import type { MouseEvent } from 'react';
import { forwardRef, Fragment, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { bridgeLines } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import {
  clamp,
  dampingFactor,
  easeInOutCubic,
  easeOutCubic,
  easeSegment,
  lerp,
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { opacity, style } from '../frame-dom';
import { REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH } from '../reel/geometry';

// The bridge from the projects to the skills. As the reel rolls away, the last project's picture gathers into a
// white drop, which falls to the middle and splashes into a spinning plus. The plus recedes as the paragraph
// lights up between the two strips. Its full stop returns to the centre and grows into the Skills card.

const TITLE = 'Skills';
/** In stage units: the title's size on the card. */
const TITLE_SIZE = 170;
/** The card starts at a shallow tilt, independent of the earlier spinning plus. */
const CARD_TILT = 30;
/** How far the card has shut, by then a line too thin to show any of the title, when the title goes. The ribbons
 * come in behind it after that, where black letters would show. */
const TITLE_GONE = 0.62;
/** In stage units: the card the square grows into. It leaves the screen around it dark, so the moment is a light in
 * the film rather than a flash of the whole screen. */
const TITLE_CARD = { width: 900, height: 560 };
/** The card's grey once grown (the plus and the full stop are white). */
const CARD_GREY = 232;
/** In stage units: the plus's arm span and thickness. */
const ARM = 104;
const BAR = 22;
/** Degrees the mark turns per unit of scene time while it is small. */
const SPIN = 560;

/** The last project's picture where the reel leaves it, in stage units (its centre and size), and its files. */
const LAST = projectRows.length - 1;
const CARD = { x: 720 + projectRows[LAST][4], y: 450, width: REEL_IMAGE_WIDTH, height: REEL_IMAGE_HEIGHT };
const LAST_PICTURE = cinematicImages.reel[(LAST - 1) * 2];
const LAST_COLOR = cinematicImages.reel[(LAST - 1) * 2 + 1];
/** Where the picture hangs as a drop before it falls to the middle, and how wide the drop is there. */
const HANG = { x: 720, y: 290 };
const DROP = 40;

const STRIP_HEIGHT = 112;
/** The two strips sit as far from the top as from the bottom. */
const STRIP_TOPS = [36, 900 - 36 - STRIP_HEIGHT] as const;
const STRIP_GAP = 10;
/** The furthest a strip slides, in stage units; a wider screen leaves it less room. */
const STRIP_TRAVEL = 900;
/** How far past each side of the screen a strip always reaches, while the screen is not too wide for it. */
const STRIP_MARGIN = 20;

/** A project's picture: its folder, its name, height at 480px wide, and mean greyscale value sampled from that file. */
type Picture = readonly [project: string, name: string, height: number, brightness: number];
// The best pictures of each project, each shown once: every project appears in both strips, never twice.
const TOP: readonly Picture[] = [
  ['findafew', 'showcase-start-from-an-idea', 270, 33],
  ['citywheels', 'catalog', 219, 235],
  ['webster', 'webster-dark', 255, 64],
  ['usof', 'demo-desktop-preview', 228, 241],
  ['chronos', 'hero', 228, 171],
  ['uevent', 'event', 229, 74],
  ['findafew', 'findafew-dark', 255, 46],
  ['citywheels', 'product', 240, 245],
  ['webster', 'dimention-selector', 228, 15],
  ['usof', 'favorites', 227, 131],
  ['chronos', 'year', 227, 245],
  ['uevent', 'company', 228, 46],
  ['findafew', 'showcase-getting-started', 270, 16]
];
const BOTTOM: readonly Picture[] = [
  ['findafew', 'showcase-findafew', 270, 26],
  ['uevent', 'demo-desktop-preview', 228, 143],
  ['chronos', 'chronos-dark', 283, 39],
  ['usof', 'dark-mode', 227, 55],
  ['webster', 'import-image', 228, 47],
  ['citywheels', 'hero', 268, 185],
  ['findafew', 'showcase-your-group', 270, 18],
  ['uevent', 'map', 226, 131],
  ['chronos', 'dashboard', 228, 211],
  ['usof', 'usof-dark', 333, 48],
  ['webster', 'shared', 226, 84],
  ['citywheels', 'categories', 212, 155],
  ['findafew', 'showcase-on-the-day', 270, 19]
];
function strip(pictures: readonly Picture[]) {
  const frames = pictures.map(([project, name, height, brightness]) => ({
    reflection: (0.015 + (0.105 * brightness) / 255).toFixed(3),
    project,
    src: `/project-media/${project}/${name}-480.webp`,
    width: Math.round((STRIP_HEIGHT * 480) / height)
  }));
  return { frames, width: frames.reduce((sum, { width }) => sum + width + STRIP_GAP, -STRIP_GAP) };
}
const STRIPS = [strip(TOP), strip(BOTTOM)] as const;

/** Where a strip's left end starts and ends, in stage units, so that it spans the screen as it slides. */
function stripPath(width: number, left: number, right: number) {
  const slack = width - (right - left);
  const travel = clamp(slack - 2 * STRIP_MARGIN, 0, STRIP_TRAVEL);
  const start = left - (slack - travel) / 2;
  return [start, start - travel] as const;
}

/** Overshoots a little before it settles, like a splash. */
function easeOutBack(progress: number) {
  const p = progress - 1;
  return 1 + 2.7 * p * p * p + 1.7 * p * p;
}

/** A pose of the drop in stage units: its centre, its box, its corners (top left, top right, bottom right, bottom
 * left), a turn and a stretch about its centre, how white and how soft the picture is, and its glow. */
interface DropPose {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly corners: readonly [number, number, number, number];
  readonly turn: number;
  readonly stretch: readonly [number, number];
  readonly white: number;
  readonly blur: number;
  readonly glow: number;
  /** How long the streak above it is, while it falls, and how bright. */
  readonly trail: readonly [number, number];
}

const round = (size: number) => [size, size, size, size] as const;
/** Turned an eighth, a box with three round corners and one square one is a drop with its point up. */
const tear = (size: number, point: number) => [size * (1 - point), size, size, size] as const;

/** The drop at time t: the last picture beads up as it rises and turns white, drips, falls and lands. */
function dropAt(t: number): DropPose {
  const fall = segmentProgress(t, ...K.dropFall);
  const impact = segmentProgress(t, K.dropFall[1], K.bridgeIn[0]);
  if (fall <= 0) {
    // The picture rises and draws in to a bead, rounding first and softening as it whitens, then hangs and
    // draws out at the bottom as a drip does before it lets go.
    const gather = segmentProgress(t, ...K.dropGather);
    const move = easeInOutCubic(gather);
    const mean = Math.exp(lerp(Math.log(Math.sqrt(CARD.width * CARD.height)), Math.log(DROP), move));
    const ratio = Math.exp(lerp(Math.log(CARD.width / CARD.height), 0, easeOutCubic(segmentProgress(gather, 0, 0.7))));
    const width = mean * Math.sqrt(ratio);
    const height = mean / Math.sqrt(ratio);
    const radius = (Math.min(width, height) / 2) * easeOutCubic(segmentProgress(gather, 0, 0.55));
    const drip = easeInOutCubic(segmentProgress(gather, 0.75, 1));
    const white = easeInOutCubic(segmentProgress(gather, 0.2, 0.75));
    return {
      x: lerp(CARD.x, HANG.x, move),
      y: lerp(CARD.y, HANG.y, move) + DROP * 0.12 * drip,
      width,
      height,
      corners: drip > 0 ? tear(radius, drip) : round(radius),
      // A bead turns unseen; the turn only shows once the point forms.
      turn: gather >= 0.72 ? 45 : 0,
      stretch: [1 - 0.06 * drip, 1 + 0.22 * drip],
      white,
      blur: 7 * Math.sin(Math.PI * segmentProgress(gather, 0.1, 0.8)),
      glow: 16 * white,
      trail: [0, 0]
    };
  }
  if (impact <= 0) {
    // It falls as things fall, faster and faster, drawn out along its way, smaller as it goes, a streak behind it.
    const size = lerp(DROP, BAR * 1.1, fall);
    return {
      x: HANG.x,
      y: lerp(HANG.y + DROP * 0.12, 450, fall * fall),
      width: size,
      height: size,
      corners: tear(size / 2, 1),
      turn: 45,
      stretch: [0.94 - 0.2 * fall, 1.22 + 0.5 * fall],
      white: 1,
      blur: 0,
      glow: 16,
      trail: [150 * fall, 0.5 * fall]
    };
  }
  // It lands: the point rounds off as it flattens, then it springs back up, a little past, into a square.
  const size = lerp(BAR * 1.1, BAR, impact);
  const into = easeOutCubic(segmentProgress(impact, 0, 0.35));
  const back = easeOutBack(segmentProgress(impact, 0.35, 1));
  const square = easeInOutCubic(segmentProgress(impact, 0.35, 1));
  const landing = impact < 0.35;
  return {
    x: 720,
    y: 450,
    width: size,
    height: size,
    corners: landing ? tear(size / 2, 1 - into) : round((size / 2) * (1 - square)),
    turn: landing ? 45 : 0,
    stretch: landing ? [lerp(0.74, 1.75, into), lerp(1.72, 0.5, into)] : [lerp(1.75, 1, back), lerp(0.5, 1, back)],
    white: 1,
    blur: 0,
    glow: 16 * (1 - square),
    trail: [150 * (1 - into), 0.5 * (1 - easeOutCubic(segmentProgress(impact, 0, 0.25)))]
  };
}

/** The rings the drop sends out as it lands, through the splash: when each runs within the landing's span, the size
 * it grows to and how bright it starts. */
const RIPPLES = [
  { start: 0, end: 0.7, size: 320, light: 0.55 },
  { start: 0.12, end: 1, size: 200, light: 0.4 }
] as const;

export interface BridgeHandle {
  measure(): void;
  /** lastColor: how far the reel's last picture has turned to colour, which the drop starts from. */
  paint(frame: HomeFrame<unknown>, lastColor?: number): boolean;
}

function cacheBridge(root: HTMLDivElement) {
  const title = root.querySelector<HTMLElement>('.cin-bridge-title');
  const statement = root.querySelector<HTMLElement>('.cin-bridge-statement');
  const ending = root.querySelector<HTMLElement>('.cin-bridge-ending');
  const stop = root.querySelector<HTMLElement>('.cin-bridge-stop');
  const across = root.querySelector<HTMLElement>('.cin-bridge-bar.across');
  const down = root.querySelector<HTMLElement>('.cin-bridge-bar.down');
  const stage = root.querySelector<HTMLElement>('.cin-bridge-stage');
  const drop = root.querySelector<HTMLElement>('.cin-bridge-drop');
  const picture = root.querySelector<HTMLElement>('.cin-bridge-drop-picture');
  const color = root.querySelector<HTMLElement>('.cin-bridge-drop-color');
  const white = root.querySelector<HTMLElement>('.cin-bridge-drop-white');
  const trail = root.querySelector<HTMLElement>('.cin-bridge-trail');
  const ripples = Array.from(root.querySelectorAll<HTMLElement>('.cin-bridge-ripple'));
  const films = Array.from(root.querySelectorAll<HTMLElement>('.cin-bridge-strip'));
  if (!title || !across || !down || !stage || !drop || !picture || !color || !white || !trail) return null;
  if (!statement || !ending || !stop) return null;
  if (films.length !== 2 || ripples.length !== RIPPLES.length) return null;
  const words = Array.from(statement.children).flatMap((line, index) =>
    Array.from(line.querySelectorAll<HTMLElement>('.cin-bridge-word'), (element) => ({
      element,
      // Overlapping starts keep the five lines moving as a single gesture.
      delay: (0.38 * index) / Math.max(1, statement.children.length - 1),
      left: 0,
      right: 0,
      y: 0,
      glow: 0,
      hover: 0
    }))
  );
  return {
    root,
    title,
    statement,
    words,
    readCount: words.length - ending.childElementCount,
    moving: false,
    stopLift: 0,
    stop,
    stopX: 0,
    stopY: 0,
    stopSize: 0,
    across,
    down,
    stage,
    drop,
    picture,
    color,
    white,
    trail,
    ripples,
    films,
    pictures: Array.from(root.querySelectorAll<HTMLImageElement>('.cin-bridge-strip img'))
  };
}

type BridgeView = NonNullable<ReturnType<typeof cacheBridge>>;

/** Return the full stop's brightness. It follows the last line in, but stays after the words fade. */
function paintStatement(view: BridgeView, { t, reducedMotion, pointer, dt }: HomeFrame<unknown>) {
  const entering = reducedMotion && t >= K.bridgeTextIn[0] ? 1 : segmentProgress(t, ...K.bridgeTextIn);
  const remaining = 1 - easeSegment(t, K.bridgeTextOut);
  opacity(view.statement, entering > 0 ? remaining : 0);
  view.moving = false;
  view.stopLift = 0;
  if (!entering || !remaining) {
    for (const word of view.words) word.glow = word.hover = 0;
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
    const hover = word.glow * remaining * arrival;
    const light = arrival * lerp(lerp(0.49, 1, read), 1, hover);
    const lift = word.hover * remaining * arrival * 5 - 16 * (1 - arrival);
    style(word.element, 'opacity', light.toFixed(3));
    style(word.element, 'transform', lift ? `translateY(${(-lift).toFixed(2)}px)` : 'none');
    if (i === view.words.length - 1) {
      view.stopLift = lift;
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
  /** A plain click on a Findafew picture opens its animated page, as the reel's link does. */
  readonly onOpenFindafew: () => void;
}

export const Bridge = forwardRef<BridgeHandle, BridgeProps>(function Bridge({ onOpenFindafew }, ref) {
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
    },
    paint(frame, lastColor = 0) {
      const { t, geometry, reducedMotion } = frame;
      const view = dom.current;
      if (!view) return false;
      const current = state.current;
      const visible = t >= K.dropGather[0] && t < K.bridgeClose[1];
      opacity(view.root, visible ? 1 : 0);
      // The strips' pictures load once the reel is on screen, not with the page.
      if (!current.loading && t >= K.workIn[0]) {
        current.loading = true;
        for (const picture of view.pictures) {
          picture.src = picture.dataset.src ?? '';
          picture.parentElement?.style.setProperty('--reflection', `url("${picture.src}")`);
        }
      }

      const grow = segmentProgress(t, ...K.bridgeGrow);
      const close = segmentProgress(t, ...K.bridgeClose);
      // Once the paragraph has cleared, the black title stays still. Only the card behind it reveals the letters.
      opacity(view.title, t >= K.bridgeTextOut[1] && close < TITLE_GONE ? 1 : 0);
      if (!visible) return false;

      const { scale, clientRect, viewport } = geometry;
      if (geometry.transform !== current.transform) {
        current.transform = geometry.transform;
        style(view.stage, 'transform', geometry.transform);
        style(view.title, 'fontSize', `${(TITLE_SIZE * scale).toFixed(1)}px`);
        style(view.title, 'top', `${(clientRect.top + 450 * scale).toFixed(1)}px`);
      }
      const x = clientRect.left + 720 * scale;
      const y = clientRect.top + 450 * scale;

      const stopLight = paintStatement(view, frame);
      const splashed = t >= K.bridgeIn[0];
      const showPlus = splashed && t < K.bridgeMorph[1];
      opacity(view.drop, splashed ? 0 : 1);
      opacity(view.across, showPlus ? 1 : stopLight);
      opacity(view.down, showPlus ? 1 : 0);
      const landed = segmentProgress(t, K.dropFall[1], K.bridgeMorph[1]);
      RIPPLES.forEach(({ start, end, size, light }, i) => {
        const ring = segmentProgress(landed, start, end);
        const ripple = view.ripples[i];
        opacity(ripple, ring > 0 && ring < 1 ? light * (1 - ring) : 0);
        if (ring <= 0 || ring >= 1) return;
        const across = lerp(BAR, size, easeOutCubic(ring)) * scale;
        style(ripple, 'transform', `translate(${(x - across / 2).toFixed(1)}px,${(y - across / 2).toFixed(1)}px)`);
        style(ripple, 'width', `${across.toFixed(1)}px`);
        style(ripple, 'height', `${across.toFixed(1)}px`);
      });
      if (!splashed) {
        const drop = dropAt(t);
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
        style(
          view.drop,
          'boxShadow',
          drop.glow > 0.1 ? `0 0 ${(drop.glow * scale).toFixed(1)}px rgb(255 255 255 / 35%)` : 'none'
        );
        style(view.picture, 'filter', drop.blur > 0.05 ? `blur(${(drop.blur * scale).toFixed(2)}px)` : 'none');
        style(view.color, 'opacity', (lastColor * (1 - drop.white)).toFixed(3));
        style(view.white, 'opacity', drop.white.toFixed(3));
        const [length, light] = drop.trail;
        opacity(view.trail, length > 0.5 ? light : 0);
        if (length > 0.5) {
          const trailWidth = drop.width * 0.4 * scale;
          style(
            view.trail,
            'transform',
            `translate(${(left - trailWidth / 2).toFixed(1)}px,${(top - length * scale).toFixed(1)}px)`
          );
          style(view.trail, 'width', `${trailWidth.toFixed(1)}px`);
          style(view.trail, 'height', `${(length * scale).toFixed(1)}px`);
        }
        return false;
      }
      opacity(view.trail, 0);

      if (stopLight > 0 && !showPlus) {
        // Lift off the baseline on a shallow arc and start opening before the full stop reaches centre.
        const travel = smoothstep(segmentProgress(t, ...K.bridgeStop));
        // Slip behind the title in the gap between the Ls so the moving dot stays intact.
        style(view.across, 'zIndex', travel < 0.8 ? '1' : 'auto');
        const dx = view.stopX * scale * (1 - travel);
        const dy = (view.stopY - view.stopLift) * scale * (1 - travel) * (1 - 0.75 * travel);
        const pulse = reducedMotion
          ? 0
          : Math.sin(Math.PI * segmentProgress(t, K.bridgeEnding[1] + 0.025, K.bridgeStop[0])) ** 2;
        const size = lerp(view.stopSize * (1 + 0.35 * pulse), BAR, travel);
        // A gentle start, with peak growth two thirds of the way through the opening.
        const grown = grow ** 3 * (4 - 3 * grow);
        const shade = Math.round(lerp(255, CARD_GREY, grown));
        style(view.across, 'backgroundColor', `rgb(${shade},${shade},${shade})`);
        const roundness = 1 - smoothstep(segmentProgress(travel, 0.25, 1));
        style(view.across, 'borderRadius', `${50 * roundness}%`);
        // Reach the outer letters before the centre of the title is fully readable.
        const wide = grown + 0.36 * smoothstep(segmentProgress(grow, 0.17, 0.64)) * (1 - grown);
        const tall = grown * lerp(0.53, 1, smoothstep(segmentProgress(grow, 0.45, 0.86)));
        const cardWidth = lerp(size, TITLE_CARD.width, wide) * scale;
        const cardHeight = lerp(size, TITLE_CARD.height, tall) * scale;
        const squash = easeInOutCubic(segmentProgress(close, 0, 0.62));
        const narrow = easeInOutCubic(segmentProgress(close, 0.55, 1));
        const width = cardWidth * (1 - narrow);
        const height = lerp(cardHeight, 2, squash);
        const tilt = reducedMotion ? 0 : CARD_TILT * (1 - smoothstep(grow));
        bar(view.across, x + dx, y + dy, roundness === 1 ? 0 : tilt, width, height);
      } else if (showPlus) {
        const angle = reducedMotion ? 0 : (t - K.bridgeIn[0]) * SPIN;
        style(view.across, 'zIndex', 'auto');
        const splash = easeOutBack(segmentProgress(t, ...K.bridgeIn));
        const morph = segmentProgress(t, ...K.bridgeMorph);
        const size = 1 - smoothstep(morph);
        const arm = lerp(lerp(BAR, ARM, splash), BAR, morph) * scale * size;
        const square = BAR * scale;
        style(view.across, 'backgroundColor', '#fff');
        style(view.across, 'borderRadius', '0');
        bar(view.across, x, y, angle, arm, square * size);
        bar(view.down, x, y, angle, square * size, arm);
      }

      // The projects pass above and below the paragraph: right to left below, left to right above. Each
      // strip spans the screen from side to side throughout, sliding as far as the screen's width leaves room.
      const passing = segmentProgress(t, ...K.bridgeStrip);
      const shown = Math.min(segmentProgress(passing, 0, 0.14), 1 - segmentProgress(passing, 0.86, 1));
      const left = -clientRect.left / scale;
      const right = (viewport.width - clientRect.left) / scale;
      view.films.forEach((film, i) => {
        opacity(film, shown);
        if (shown <= 0) return;
        const [start, end] = stripPath(STRIPS[i].width, left, right);
        const at = i === 0 ? lerp(end, start, passing) : lerp(start, end, passing);
        style(film, 'transform', `translateX(${at.toFixed(1)}px)`);
      });
      return view.moving;
    }
  }));

  return (
    <div ref={root} className="cin-bridge" aria-hidden="true">
      <div className="cin-bridge-stage">
        {STRIPS.map(({ frames }, row) => (
          <div className="cin-bridge-strip" key={row} style={{ top: STRIP_TOPS[row], height: STRIP_HEIGHT }}>
            {/* Each picture opens its project, as the reel's links do. They stay out of the keyboard's way: the reel
                has the same links in order, and these only pass by. */}
            {frames.map(({ project, src, width, reflection }) => (
              <a
                key={src}
                className="cin-bridge-picture"
                style={{ color: `rgb(255 255 255 / ${reflection})` }}
                href={`/projects/${project}`}
                tabIndex={-1}
                data-cursor="Open"
                onClick={(event) => {
                  if (project === 'findafew' && plainClick(event)) {
                    event.preventDefault();
                    onOpenFindafew();
                  }
                }}>
                <img data-src={src} alt="" width={width} height={STRIP_HEIGHT} decoding="async" />
              </a>
            ))}
          </div>
        ))}
        <p className="cin-bridge-statement">
          {bridgeLines.slice(0, -1).map((line) => (
            <span key={line}>{words(line)}</span>
          ))}
          <strong>
            <span className="cin-bridge-ending">{words(bridgeLines[bridgeLines.length - 1].slice(0, -1))}</span>
            <span className="cin-bridge-stop">.</span>
          </strong>
        </p>
      </div>
      {RIPPLES.map((_, i) => (
        <i className="cin-bridge-ripple" key={i} />
      ))}
      <i className="cin-bridge-trail" />
      <div className="cin-bridge-drop">
        <div className="cin-bridge-drop-picture">
          <img src={LAST_PICTURE.src} alt="" decoding="async" />
          <img className="cin-bridge-drop-color" src={LAST_COLOR.src} alt="" decoding="async" />
          <i className="cin-bridge-drop-vignette" />
        </div>
        <i className="cin-bridge-drop-white" />
      </div>
      <i className="cin-bridge-bar across" />
      <i className="cin-bridge-bar down" />
      <div className="cin-bridge-title">{TITLE}</div>
    </div>
  );
});
