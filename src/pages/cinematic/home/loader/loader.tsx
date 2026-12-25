import './loader.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import type { CinematicImageAsset } from '@/assets/cinematic/images';
import { createSheetRenderer, flightCloth, type Sheet, type SheetRenderer } from '@/components/motion/sheet-gl';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { clamp, easeInOutCubic, easeInOutExpo, easeOutExpo, lerp, smoothstep } from '@/lib/cinematic/easing';
import { cn } from '@/lib/utils';

import type { LoaderDestination } from './destination';
import { loaderRowPicture } from './destination';

interface LoaderFrame {
  readonly now: number;
  /** Wall-clock origin on the scheduler clock. Defaults to the first paint. */
  readonly startedAt?: number;
  readonly width: number;
  readonly height: number;
  readonly loaded: number;
  readonly total: number;
  readonly reducedMotion: boolean;
}

export interface LoaderHandle {
  /** Returns true while the shared scheduler needs another frame. */
  paint(frame: LoaderFrame): boolean;
}

export interface LoaderProps {
  /** Offer the switch to the version without motion: only while loading the home page. */
  offerSwitch: boolean;
  /** Return the latest destination cached by the route after seeking and measuring outside RAF. */
  destination: () => LoaderDestination;
  onLand: (destination: LoaderDestination, now: number) => void;
  /** Hand the page back its own scale at the landing point; the loader no longer zooms it. */
  onOpening: (destination: LoaderDestination, scale: number) => void;
  /** Unmount the loader. Also called on reduced-motion bypass. */
  onSettle: () => void;
}

// An asset-gated progress line, then the row opens, the cards fly in and the black gives way to the page.
const MIN_PRELOAD_MS = 700;
const MAX_PRELOAD_MS = 2600;
// The row, timed as on surya-aditya.com: each side card slides out from behind the middle one over 1.3 s,
// 60 ms after the one inside it.
const REVEAL_DELAY_MS = 580;
const REVEAL_STAGGER_MS = 60;
const REVEAL_MS = 1300;
const BEFORE_FLIGHT_MS = 1800;
// The way in: every card flies to the landing over 1.5 s, the middle first, each 60 ms after the one inside it.
const FLIGHT_MS = 1500;
const FLIGHT_STAGGER_MS = 60;
const LEAVE_FADE_MS = 300;
/** How far the colours of a card come apart on the move, as a share of it. */
const APART = 0.06;
const CARD_WIDTH = 96;
const CARD_HEIGHT = 118;
const CARD_SPACING = 150;
const MARK_SIZE = 42;
const ROW_SIDE_COUNT = 6;
const ROW_INDICES = Array.from({ length: ROW_SIDE_COUNT * 2 + 1 }, (_, index) => index - ROW_SIDE_COUNT);
// The last card lands here. The page takes over at that moment: its own picture and mark appear exactly under the
// loader's, the side cards and the mark go, and the middle card dissolves into the page's picture.
const LAST_LANDING_MS = FLIGHT_MS + ROW_SIDE_COUNT * FLIGHT_STAGGER_MS;
const HANDOFF_FADE_MS = 200;
// The black gives way to the page while the cards are in the air, and is gone before the hand-off, the landing
// spot staying black until the middle card is on it.
const BACKDROP_FROM_MS = 600;
const BACKDROP_MS = 1200;
const LEAVE_MS = LAST_LANDING_MS + HANDOFF_FADE_MS;
const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);

interface CardElements {
  readonly outer: HTMLDivElement;
  readonly clip: HTMLElement;
  readonly image: HTMLImageElement;
}

interface LoaderElements {
  readonly background: HTMLElement;
  readonly cover: HTMLElement;
  readonly progress: HTMLElement;
  readonly mark: HTMLElement;
  readonly cards: readonly CardElements[];
}

interface LoaderState {
  start?: number;
  progress: number;
  ready?: number;
  flight?: number;
  landed?: number;
  destination?: LoaderDestination;
  asset?: CinematicImageAsset;
  /** The page's own crop of the landing picture, where it is not the loader's. */
  focus?: readonly [number, number];
  lock: boolean;
  done: boolean;
}

function cacheElements(root: HTMLElement): LoaderElements | null {
  const background = root.querySelector<HTMLElement>('.cin-loader-bg');
  const cover = root.querySelector<HTMLElement>('.cin-loader-cover');
  const progress = root.querySelector<HTMLElement>('.cin-loader-line');
  const mark = root.querySelector<HTMLElement>('.cin-loader-mark');
  const cards = Array.from(root.querySelectorAll<HTMLDivElement>('.cin-loader-card'), (outer): CardElements | null => {
    const clip = outer.querySelector<HTMLElement>('.cin-loader-clip');
    const image = outer.querySelector<HTMLImageElement>('img');
    return clip && image ? { outer, clip, image } : null;
  });
  if (!background || !cover || !progress || !mark || cards.some((card) => card === null)) return null;
  return {
    background,
    cover,
    progress,
    mark,
    cards: cards.filter((card): card is CardElements => card !== null)
  };
}

function setTop(card: CardElements, state: LoaderState, destination: LoaderDestination) {
  const { image, kind, color, focus } = destination;
  if (state.asset?.src !== image.src) card.image.src = image.src;
  state.asset = image;
  state.focus = focus;
  card.outer.classList.toggle('cin-loader-cut', kind === 'footer');
  card.outer.classList.toggle('cin-loader-color', Boolean(color));
}

/** Whether the card's picture is this source: the side cards keep the relative path they were given. */
const showsSource = (image: HTMLImageElement, src: string) => image.src === src || image.getAttribute('src') === src;

/** Apply the source crop in client space, canceling the slit scale before sampling the image. */
function placeCard(
  card: CardElements,
  asset: { readonly width: number; readonly height: number; readonly focus?: readonly [number, number] },
  { x, y, width, height }: { x: number; y: number; width: number; height: number },
  opening: number,
  center: boolean,
  cut: boolean,
  opacity: number
) {
  card.outer.style.opacity = String(opening > 0 ? opacity : 0);
  if (opening <= 0 || opacity <= 0) return;
  const w = Number(width.toFixed(1));
  const h = Number(height.toFixed(1));
  card.outer.style.transform = `translate3d(${(x - width / 2).toFixed(2)}px,${(y - height / 2).toFixed(2)}px,0) scale(${w / CARD_WIDTH},${h / CARD_HEIGHT})`;
  card.clip.style.transform = center ? `scaleY(${opening})` : `scaleX(${opening})`;
  const sx = w / asset.width;
  const sy = h / asset.height;
  const fit = cut ? Math.min(sx, sy) : Math.max(sx, sy);
  const iw = asset.width * fit;
  const ih = asset.height * fit;
  const inverse = 1 / opening;
  const undo = center
    ? `translateY(${((1 - inverse) * CARD_HEIGHT) / 2}px) scaleY(${inverse})`
    : `translateX(${((1 - inverse) * CARD_WIDTH) / 2}px) scaleX(${inverse})`;
  const [across, down] = asset.focus ?? [0.5, cut ? 1 : 0.22];
  const left = ((w - iw) * across * CARD_WIDTH) / w;
  const top = ((h - ih) * down * CARD_HEIGHT) / h;
  card.image.style.transform = `${undo} translate(${left}px,${top}px) scale(${iw / w},${ih / h})`;
}

/** Where a card's corners fall in its picture, as the DOM card crops it: offset and size in the picture's 0..1. */
function cardCrop(
  asset: { readonly width: number; readonly height: number; readonly focus?: readonly [number, number] },
  width: number,
  height: number,
  cut: boolean
): [number, number, number, number] {
  const sx = width / asset.width;
  const sy = height / asset.height;
  const fit = cut ? Math.min(sx, sy) : Math.max(sx, sy);
  const iw = asset.width * fit;
  const ih = asset.height * fit;
  const [across, down] = asset.focus ?? [0.5, cut ? 1 : 0.22];
  const left = (width - iw) * across;
  const top = (height - ih) * down;
  return [-left / iw, -top / ih, width / iw, height / ih];
}

export const Loader = forwardRef<LoaderHandle, LoaderProps>(function Loader(
  { offerSwitch, destination, onLand, onOpening, onSettle },
  ref
) {
  const root = useRef<HTMLDivElement>(null);
  const elements = useRef<LoaderElements | null>(null);
  const state = useRef<LoaderState>({ progress: 0, lock: true, done: false });
  const leave = useRef<HTMLDivElement>(null);
  /** The cards bow as they slide out and billow as they fly; WebGL draws them as lit sheets where it can. */
  const sheets = useRef<SheetRenderer | null>(null);

  useLayoutEffect(() => {
    const rootElement = root.current;
    if (!rootElement) return;
    const current = state.current;
    elements.current = cacheElements(rootElement);
    const renderer = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : createSheetRenderer();
    if (renderer) {
      renderer.canvas.className = 'cin-loader-sheets';
      rootElement.querySelector('.cin-loader-mark')?.before(renderer.canvas);
    }
    sheets.current = renderer;
    const stopScroll = (event: Event) => {
      if (current.lock) event.preventDefault();
    };
    const stopScrollKey = (event: KeyboardEvent) => {
      // Space still presses the version switch.
      if (event.target instanceof Element && event.target.closest('button, a')) return;
      if (SCROLL_KEYS.has(event.key)) stopScroll(event);
    };
    window.addEventListener('keydown', stopScrollKey);
    window.addEventListener('wheel', stopScroll, { passive: false });
    window.addEventListener('touchmove', stopScroll, { passive: false });
    return () => {
      elements.current = null;
      sheets.current?.dispose();
      sheets.current = null;
      window.removeEventListener('keydown', stopScrollKey);
      window.removeEventListener('wheel', stopScroll);
      window.removeEventListener('touchmove', stopScroll);
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      paint(frame) {
        const nodes = elements.current;
        const current = state.current;
        if (!nodes || current.done) return false;
        const settle = () => {
          current.done = true;
          current.lock = false;
          sheets.current?.dispose();
          sheets.current = null;
          onSettle();
          return false;
        };
        if (frame.reducedMotion) {
          if (current.landed !== undefined && current.destination) onOpening(current.destination, 1);
          return settle();
        }
        current.start ??= frame.startedAt ?? frame.now;
        const elapsed = frame.now - current.start;
        const real = Math.min(1, frame.loaded / Math.max(1, frame.total));
        current.progress += (Math.min(real, Math.min(1, elapsed / MIN_PRELOAD_MS)) - current.progress) * 0.2;
        if (elapsed > MAX_PRELOAD_MS) current.progress = 1;
        if (current.ready === undefined && current.progress > 0.995 && elapsed >= MIN_PRELOAD_MS) {
          current.ready = frame.now;
          setTop(nodes.cards[ROW_SIDE_COUNT], current, destination());
        }
        const sinceReady = current.ready === undefined ? -1 : frame.now - current.ready;
        if (current.flight === undefined && sinceReady > BEFORE_FLIGHT_MS) {
          current.flight = frame.now;
          current.destination = destination();
        }
        const target = current.destination;
        const k = Math.min(frame.width / 1440, frame.height / 900);
        if (k <= 0) return true;
        const cx = frame.width / 2;
        const rowY = frame.height / 2 + 44 * k;
        const cw = CARD_WIDTH * k;
        const ch = CARD_HEIGHT * k;
        const markSize = MARK_SIZE * k;
        nodes.progress.style.transform = `translate(-50%,-50%) scaleX(${k * current.progress})`;
        nodes.progress.style.opacity = String(1 - clamp(sinceReady / 260));

        const sinceFlight = current.flight === undefined ? -1 : frame.now - current.flight;
        const leaving = Math.max(0, sinceFlight);
        // The way out stays until the cards start to fly, then fades with the rest of the chrome.
        if (leave.current) {
          const shown = 1 - clamp(sinceFlight / LEAVE_FADE_MS);
          leave.current.style.opacity = String(shown);
          leave.current.style.visibility = shown > 0.02 ? '' : 'hidden';
        }
        // The middle card's own flight leads; the page takes over once the last card is down.
        const centerFlight = target && sinceFlight >= 0 ? clamp(sinceFlight / FLIGHT_MS) : 0;
        const centerEase = easeInOutExpo(centerFlight);
        const centerDown = Boolean(target && sinceFlight >= FLIGHT_MS);
        const landed = Boolean(target && sinceFlight >= LAST_LANDING_MS);
        if (landed && current.landed === undefined && target) {
          current.landed = frame.now;
          onLand(target, frame.now);
          onOpening(target, 1);
        }
        const gone = clamp((leaving - LAST_LANDING_MS) / HANDOFF_FADE_MS);
        // Where nothing on the page matches the picture (the build stages, the skills, the footer's portrait in
        // points), the cards gather towards it at a card's size and fade on the way, instead of landing.
        const soft =
          Boolean(target?.soft) || target?.kind === 'skills' || target?.kind === 'process' || target?.kind === 'footer';
        const landingWidth = soft ? cw * 1.5625 : (target?.rect.width ?? cw);
        const landingHeight = soft ? ch * 1.5625 : (target?.rect.height ?? ch);

        const renderer = sheets.current;
        const drawn: (Sheet & { z: number })[] = [];
        nodes.cards.forEach((card, index) => {
          const n = ROW_INDICES[index];
          const distance = Math.abs(n);
          const side = Math.sign(n);
          // In the row: the middle card opens down from its centre; a side card slides out from behind it, growing
          // from three quarters of its size, its picture settling from a little closer, its height bowed outwards.
          let opening: number;
          let rowX = cx;
          let rowWidth = cw;
          let rowHeight = ch;
          let curve = 0;
          let media = 1;
          let shown = 1;
          if (n === 0) {
            opening = easeInOutCubic(clamp((sinceReady - 280) / 460));
          } else {
            const reveal = clamp((sinceReady - (REVEAL_DELAY_MS + distance * REVEAL_STAGGER_MS)) / REVEAL_MS);
            const out = easeOutExpo(reveal);
            const size = 0.74 + 0.26 * out;
            rowWidth = cw * size;
            rowHeight = ch * size;
            rowX = cx + n * CARD_SPACING * k - side * cw * 0.65 * (1 - out);
            opening = out;
            const bowing = Math.max(0, (out - 0.2) / 0.8);
            curve = reveal >= 1 ? 0 : Math.sin(Math.PI * bowing) * Math.sqrt(bowing) * 1.25;
            media = 1 + 0.08 * (1 - out);
            shown = smoothstep(clamp(out / 0.1));
          }
          // In the air: from its place in the row to the landing, eased in and out.
          const flight =
            target && sinceFlight >= 0 ? clamp((sinceFlight - distance * FLIGHT_STAGGER_MS) / FLIGHT_MS) : 0;
          const eased = easeInOutExpo(flight);
          const toX = target?.rect.x ?? rowX;
          const toY = target?.rect.y ?? rowY;
          const x = lerp(rowX, toX, eased);
          const y = lerp(rowY, toY, eased);
          const width = lerp(rowWidth, target ? landingWidth : rowWidth, eased);
          const height = lerp(rowHeight, target ? landingHeight : rowHeight, eased);
          const cloth = flightCloth(flight, eased, toX - rowX, toY - rowY, ch);
          const asset = n ? loaderRowPicture(n) : current.asset;
          if (!asset) return;
          let opacity = shown;
          if (soft) opacity *= 1 - smoothstep(clamp((eased - 0.35) / 0.6));
          if (n && landed) opacity = 0;
          else if (landed) opacity *= 1 - smoothstep(gone);
          const cardCut = n === 0 && current.asset?.role === 'footer-portrait';
          const cropped = n === 0 && current.focus ? { ...asset, focus: current.focus } : asset;
          const visible = opening > 0 && opacity > 0;
          if (renderer && visible && showsSource(card.image, asset.src) && renderer.ready(card.image)) {
            if (card.outer.style.visibility !== 'hidden') card.outer.style.visibility = 'hidden';
            drawn.push({
              z: 50 - distance,
              image: card.image,
              x: x - width / 2,
              y: y - height / 2,
              width,
              height,
              crop: cardCrop(cropped, width, height, cardCut),
              flow: cloth.flow,
              bend: cloth.bend,
              phase: cloth.phase,
              curve,
              direction: side,
              media,
              opacity,
              tone: card.outer.classList.contains('cin-loader-color') ? 1 : 0,
              // The light of the pictures beside it comes apart as they slide out and as they fly.
              apart: n
                ? [APART * (side * curve + cloth.flow[0] * cloth.bend), APART * cloth.flow[1] * cloth.bend]
                : undefined,
              back: cardCut ? [0, 0, 0, 0] : [17 / 255, 17 / 255, 17 / 255, 1],
              open: opening,
              openDown: n === 0,
              radius: cardCut ? 0 : 2
            });
            return;
          }
          if (card.outer.style.visibility === 'hidden') card.outer.style.visibility = '';
          placeCard(card, cropped, { x, y, width, height }, opening, n === 0, cardCut, opacity);
        });
        renderer?.draw(
          drawn.sort((a, b) => a.z - b.z),
          frame.width,
          frame.height
        );

        const rise = easeInOutCubic(clamp((sinceReady - 320) / 520));
        const formation = easeInOutCubic(clamp(sinceReady / 420));
        const row = rowY - ch / 2 - 8 * k - markSize / 2;
        let mx = cx;
        let my = lerp(frame.height / 2, row, rise);
        let markScale = 1;
        let markOpacity = sinceReady < 0 ? 0 : 1;
        if (target?.mark) {
          mx = lerp(cx, target.mark.x, centerEase);
          my = lerp(row, target.mark.y, centerEase);
          markScale = lerp(1, target.mark.height / markSize, centerEase);
          // One mark at a time: the page's own appears the moment this one goes, so the two never overlap.
          markOpacity = landed ? 0 : 1;
        } else if (current.flight !== undefined) {
          markOpacity = 1 - smoothstep(clamp(centerFlight / 0.4));
          my = row - 14 * k * smoothstep(centerFlight);
        }
        nodes.mark.style.opacity = String(markOpacity);
        nodes.mark.style.transform = `translate(${mx.toFixed(1)}px,${my.toFixed(1)}px) translate(-50%,-50%) scale(${(markScale * k).toFixed(4)},${(Math.max(0.02, formation) * markScale * k).toFixed(4)})`;

        // No window opens: the black fades while the cards are in the air, the landing spot staying black until
        // the middle card is on it, so the page's own picture never shows twice.
        const backdrop =
          sinceFlight < 0 ? 1 : 1 - easeInOutCubic(clamp((sinceFlight - BACKDROP_FROM_MS) / BACKDROP_MS));
        nodes.background.style.opacity = String(Math.round(backdrop * 1000) / 1000);
        if (target && sinceFlight >= 0 && !centerDown && !soft) {
          const { x, y, width, height, radius } = target.rect;
          nodes.cover.style.transform = `translate(${(x - width / 2).toFixed(2)}px,${(y - height / 2).toFixed(2)}px)`;
          nodes.cover.style.width = `${width.toFixed(2)}px`;
          nodes.cover.style.height = `${height.toFixed(2)}px`;
          nodes.cover.style.borderRadius = `${radius}px`;
          nodes.cover.style.opacity = '1';
        } else {
          nodes.cover.style.opacity = '0';
        }
        if (landed && leaving >= LEAVE_MS) return settle();
        return true;
      }
    }),
    [destination, onLand, onOpening, onSettle]
  );

  return (
    <div className="cin-loader" ref={root}>
      <div className="cin-loader-bg" />
      <div className="cin-loader-cover" />
      <div className="cin-loader-line" />
      {ROW_INDICES.map((n) => (
        <div className={cn('cin-loader-card', n && 'cin-loader-color')} style={{ zIndex: 50 - Math.abs(n) }} key={n}>
          <div className="cin-loader-clip">
            <img alt="" src={n ? loaderRowPicture(n).src : undefined} />
          </div>
        </div>
      ))}
      <div className="cin-loader-mark" aria-hidden="true">
        <span>MK</span>
      </div>
      <div className="cin-loader-leave" ref={leave}>
        {offerSwitch && <ExperienceSwitch />}
      </div>
      <p className="sr-only" role="status">
        Loading the portfolio
      </p>
    </div>
  );
});
