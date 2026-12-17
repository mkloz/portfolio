import './bridge.css';

import type { MouseEvent } from 'react';
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { projectRows } from '@/data/cinematic/home-reel';
import { clamp, easeInOutCubic, easeOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { opacity, style } from '../frame-dom';

// The bridge from the projects to the skills. As the reel rolls away, the last project's picture gathers into a
// white drop, which falls to the middle and splashes into a spinning plus. The plus draws its arms in to a small
// square while the projects pass above and below it, each way. The square grows into a soft white card in the
// middle of the dark screen and reveals the next section's title, there all along in black on black. The card shuts
// to a line and a point, like an old television.

const TITLE = 'Skills';
/** In stage units: the title's size on the card. */
const TITLE_SIZE = 170;
/** How far the square has grown while the title darkens in. Smaller, the square is narrower than a letter's stroke,
 * and a full-black title would cut it into slivers. */
const TITLE_IN = [0.2, 0.5] as const;
/** How far the card has shut, by then a line too thin to show any of the title, when the title goes. The ribbons
 * come in behind it after that, where black letters would show. */
const TITLE_GONE = 0.62;
/** In stage units: the card the square grows into. It leaves the screen around it dark, so the moment is a light in
 * the film rather than a flash of the whole screen. */
const TITLE_CARD = { width: 900, height: 560 };
/** The card's grey once grown (the plus and the small square are white): softer than white on the dark film. */
const CARD_GREY = 232;
/** In stage units: the plus's arm span and thickness. The square it becomes is as wide as an arm is thick. */
const ARM = 104;
const BAR = 22;
/** Degrees the mark turns per unit of scene time while it is small. */
const SPIN = 560;

/** The last project's picture where the reel leaves it, in stage units (its centre and size), and its files. */
const LAST = projectRows.length - 1;
const CARD = { x: 550 + projectRows[LAST][4] + 170, y: 450, width: 340, height: 236 };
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

/** A project's picture: its folder, its name, and the height of its file 480 pixels wide. */
type Picture = readonly [project: string, name: string, height: number];
// The best pictures of each project, each shown once: every project appears in both strips, never twice.
const TOP: readonly Picture[] = [
  ['findafew', 'showcase-start-from-an-idea', 270],
  ['citywheels', 'catalog', 219],
  ['webster', 'webster-dark', 255],
  ['usof', 'demo-desktop-preview', 228],
  ['chronos', 'hero', 228],
  ['uevent', 'event', 229],
  ['findafew', 'findafew-dark', 255],
  ['citywheels', 'product', 240],
  ['webster', 'dimention-selector', 228],
  ['usof', 'favorites', 227],
  ['chronos', 'year', 227],
  ['uevent', 'company', 228],
  ['findafew', 'showcase-getting-started', 270]
];
const BOTTOM: readonly Picture[] = [
  ['findafew', 'showcase-findafew', 270],
  ['uevent', 'demo-desktop-preview', 228],
  ['chronos', 'chronos-dark', 283],
  ['usof', 'dark-mode', 227],
  ['webster', 'import-image', 228],
  ['citywheels', 'hero', 268],
  ['findafew', 'showcase-your-group', 270],
  ['uevent', 'map', 226],
  ['chronos', 'dashboard', 228],
  ['usof', 'usof-dark', 333],
  ['webster', 'shared', 226],
  ['citywheels', 'categories', 212],
  ['findafew', 'showcase-on-the-day', 270]
];
function strip(pictures: readonly Picture[]) {
  const frames = pictures.map(([project, name, height]) => ({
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
  /** lastColor: how far the reel's last picture has turned to colour, which the drop starts from. */
  paint(frame: HomeFrame<unknown>, lastColor?: number): void;
}

function cacheBridge(root: HTMLDivElement) {
  const title = root.querySelector<HTMLElement>('.cin-bridge-title');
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
  if (films.length !== 2 || ripples.length !== RIPPLES.length) return null;
  return {
    root,
    title,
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
    paint({ t, geometry }, lastColor = 0) {
      const view = dom.current;
      if (!view) return;
      const current = state.current;
      const visible = t >= K.dropGather[0] && t < K.bridgeClose[1];
      opacity(view.root, visible ? 1 : 0);
      // The strips' pictures load once the reel is on screen, not with the page.
      if (!current.loading && t >= K.workIn[0]) {
        current.loading = true;
        for (const picture of view.pictures) picture.src = picture.dataset.src ?? '';
      }

      // The title is there all along, still, in black on the black screen: unseen until the white square grows under
      // it, so the square reveals it rather than bringing it in, and hides it again as the card shuts.
      const grow = segmentProgress(t, ...K.bridgeGrow);
      const close = segmentProgress(t, ...K.bridgeClose);
      opacity(view.title, visible && close < TITLE_GONE ? segmentProgress(grow, ...TITLE_IN) : 0);
      if (!visible) return;

      const { scale, clientRect, viewport } = geometry;
      if (geometry.transform !== current.transform) {
        current.transform = geometry.transform;
        style(view.stage, 'transform', geometry.transform);
        style(view.title, 'fontSize', `${(TITLE_SIZE * scale).toFixed(1)}px`);
        style(view.title, 'top', `${(clientRect.top + 450 * scale).toFixed(1)}px`);
      }
      const x = clientRect.left + 720 * scale;
      const y = clientRect.top + 450 * scale;

      // Until the splash, the drop is the mark; from the splash on, the two bars are.
      const splashed = t >= K.bridgeIn[0];
      opacity(view.drop, splashed ? 0 : 1);
      opacity(view.across, splashed ? 1 : 0);
      opacity(view.down, splashed ? 1 : 0);
      const landed = segmentProgress(t, K.dropFall[1], K.bridgeIn[1] + 0.2);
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
        return;
      }
      opacity(view.trail, 0);

      // The drop splashes out into a plus that turns while it is small and unwinds to square as it grows.
      const splash = easeOutBack(segmentProgress(t, ...K.bridgeIn));
      const morph = easeInOutCubic(segmentProgress(t, ...K.bridgeMorph));
      const grown = easeInOutCubic(grow);
      const angle = (t - K.bridgeIn[0]) * SPIN * (1 - grown);
      const square = BAR * scale;
      const shade = Math.round(lerp(255, CARD_GREY, grown));
      const fill = `rgb(${shade},${shade},${shade})`;
      style(view.across, 'backgroundColor', fill);
      style(view.down, 'backgroundColor', fill);
      if (grow > 0) {
        // The square grows at an even rate of scale to the card, turning square to it as it goes.
        const cardWidth = Math.exp(lerp(Math.log(square), Math.log(TITLE_CARD.width * scale), grown));
        const cardHeight = Math.exp(lerp(Math.log(square), Math.log(TITLE_CARD.height * scale), grown));
        const squash = easeInOutCubic(segmentProgress(close, 0, 0.62));
        const narrow = easeInOutCubic(segmentProgress(close, 0.55, 1));
        const width = cardWidth * (1 - narrow);
        const height = lerp(cardHeight, 2, squash);
        bar(view.across, x, y, angle, width, height);
        bar(view.down, x, y, angle, width, height);
      } else {
        const arm = lerp(lerp(BAR, ARM, splash), BAR, morph) * scale;
        bar(view.across, x, y, angle, arm, square);
        bar(view.down, x, y, angle, square, arm);
      }

      // The projects pass above and below the small square: right to left below, left to right above. Each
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
    }
  }));

  return (
    <div ref={root} className="cin-bridge" aria-hidden="true">
      <div className="cin-bridge-stage">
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
