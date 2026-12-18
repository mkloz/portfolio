import './loader.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import type { CinematicImageAsset } from '@/assets/cinematic/images';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { clamp, easeInOutCubic, easeOutExpo, lerp, smoothstep } from '@/lib/cinematic/easing';

import { createDrape, createSheetRenderer, type Drape, type Sheet, type SheetRenderer, stepDrape } from '../sheet-gl';
import type { LoaderDestination } from './destination';
import { loaderRowPicture } from './destination';

export interface LoaderFrame {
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
  /** Zoom the home pin or the project stage around the landing point in client coordinates. */
  onOpening: (destination: LoaderDestination, scale: number) => void;
  /** Clear the stage zoom and unmount the loader. Also called on reduced-motion bypass. */
  onSettle: () => void;
}

// The source runs an asset-gated progress line, then opens, stacks, flies and reveals.
const MIN_PRELOAD_MS = 700;
const MAX_PRELOAD_MS = 2600;
const BEFORE_FLIGHT_MS = 1400;
const STACK_MS = 760;
const FLIGHT_MS = 980;
const LEAVE_FADE_MS = 300;
const OPEN_MS = 920;
const HANDOFF_ZOOM = 1.06;
const CARD_WIDTH = 96;
const CARD_HEIGHT = 118;
const MARK_SIZE = 42;
const ROW_SIDE_COUNT = 6;
const ROW_INDICES = Array.from({ length: ROW_SIDE_COUNT * 2 + 1 }, (_, index) => index - ROW_SIDE_COUNT);
const WINDOW_CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);

interface CardElements {
  readonly outer: HTMLDivElement;
  readonly clip: HTMLElement;
  readonly plain: HTMLElement | null;
  readonly outline: readonly HTMLElement[];
  readonly image: HTMLImageElement;
}

interface LoaderElements {
  readonly background: HTMLElement;
  readonly progress: HTMLElement;
  readonly mark: HTMLElement;
  readonly cards: readonly CardElements[];
  readonly panels: readonly HTMLElement[];
  readonly corners: readonly HTMLElement[];
}

interface LoaderState {
  start?: number;
  progress: number;
  ready?: number;
  flight?: number;
  landed?: number;
  destination?: LoaderDestination;
  asset?: CinematicImageAsset;
  lock: boolean;
  done: boolean;
}

function cacheElements(root: HTMLElement): LoaderElements | null {
  const background = root.querySelector<HTMLElement>('.cin-loader-bg');
  const progress = root.querySelector<HTMLElement>('.cin-loader-line');
  const mark = root.querySelector<HTMLElement>('.cin-loader-mark');
  const cards = Array.from(root.querySelectorAll<HTMLDivElement>('.cin-loader-card'), (outer): CardElements | null => {
    const clip = outer.querySelector<HTMLElement>('.cin-loader-clip');
    const image = outer.querySelector<HTMLImageElement>('img');
    const plain = outer.querySelector<HTMLElement>('.cin-loader-plain');
    const outline = Array.from(outer.querySelectorAll<HTMLElement>('.cin-loader-outline'));
    return clip && image ? { outer, clip, image, plain, outline } : null;
  });
  if (!background || !progress || !mark || cards.some((card) => card === null)) return null;
  return {
    background,
    progress,
    mark,
    cards: cards.filter((card): card is CardElements => card !== null),
    panels: Array.from(root.querySelectorAll<HTMLElement>('.cin-loader-mask')),
    corners: Array.from(root.querySelectorAll<HTMLElement>('.cin-loader-corner'))
  };
}

function setTop(card: CardElements, state: LoaderState, destination: LoaderDestination) {
  const { image, kind, color } = destination;
  if (state.asset?.src !== image.src) card.image.src = image.src;
  state.asset = image;
  card.outer.classList.toggle('cin-loader-cut', kind === 'footer');
  card.outer.classList.toggle('cin-loader-color', Boolean(color));
}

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

function maskPanel(element: HTMLElement, x: number, y: number, width: number, height: number) {
  element.style.transform = `translate(${x}px,${y}px) scale(${Math.max(0, width)},${Math.max(0, height)})`;
  element.style.opacity = '1';
}

function openWindow(
  { panels, corners }: LoaderElements,
  { rect }: LoaderDestination,
  { width, height }: LoaderFrame,
  opening: number,
  scale: number
) {
  // Four flat panels and four fixed radial corner masks reproduce the box-shadow window.
  const pad = 60;
  const left = Number(lerp(rect.x - (rect.width * HANDOFF_ZOOM) / 2, -pad, opening).toFixed(1));
  const top = Number(lerp(rect.y - (rect.height * HANDOFF_ZOOM) / 2, -pad, opening).toFixed(1));
  const right = lerp(rect.x + (rect.width * HANDOFF_ZOOM) / 2, width + pad, opening);
  const bottom = lerp(rect.y + (rect.height * HANDOFF_ZOOM) / 2, height + pad, opening);
  const radius = lerp(rect.radius * HANDOFF_ZOOM, 0, opening) + 18 * scale * Math.sin(Math.PI * opening);
  maskPanel(panels[0], 0, 0, width, top);
  maskPanel(panels[1], 0, bottom, width, height - bottom);
  maskPanel(panels[2], 0, top, left, bottom - top);
  maskPanel(panels[3], right, top, width - right, bottom - top);
  maskPanel(corners[0], left, top, radius, radius);
  maskPanel(corners[1], right - radius, top, radius, radius);
  maskPanel(corners[2], left, bottom - radius, radius, radius);
  maskPanel(corners[3], right - radius, bottom - radius, radius, radius);
}

export const Loader = forwardRef<LoaderHandle, LoaderProps>(function Loader(
  { offerSwitch, destination, onLand, onOpening, onSettle },
  ref
) {
  const root = useRef<HTMLDivElement>(null);
  const elements = useRef<LoaderElements | null>(null);
  const state = useRef<LoaderState>({ progress: 0, lock: true, done: false });
  const leave = useRef<HTMLDivElement>(null);
  /** Each card bends like cloth as it moves; WebGL draws it as a lit sheet where it can. */
  const drapes = useRef<Drape[]>([]);
  const sheets = useRef<SheetRenderer | null>(null);

  useLayoutEffect(() => {
    const rootElement = root.current;
    if (!rootElement) return;
    const current = state.current;
    elements.current = cacheElements(rootElement);
    drapes.current = (elements.current?.cards ?? []).map(() => createDrape());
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
      drapes.current = [];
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
        // The way out stays until the window starts to fly, then fades with the rest of the chrome.
        if (leave.current) {
          const shown = 1 - clamp(sinceFlight / LEAVE_FADE_MS);
          leave.current.style.opacity = String(shown);
          leave.current.style.visibility = shown > 0.02 ? '' : 'hidden';
        }
        const stack = clamp(sinceFlight / STACK_MS);
        const flight = clamp(sinceFlight / FLIGHT_MS);
        const landed = Boolean(target && sinceFlight >= FLIGHT_MS);
        const reveal = clamp((sinceFlight - FLIGHT_MS) / OPEN_MS);
        const flightEase = easeInOutCubic(flight);
        const ax = target ? lerp(cx, target.rect.x, flightEase) : cx;
        const ay = target ? lerp(rowY, target.rect.y, flightEase) : rowY;
        const aw = target ? lerp(cw, target.rect.width * HANDOFF_ZOOM, flightEase) : cw;
        const ah = target ? lerp(ch, target.rect.height * HANDOFF_ZOOM, flightEase) : ch;
        if (landed && current.landed === undefined && target) {
          current.landed = frame.now;
          onLand(target, frame.now);
        }

        const cut = target?.kind === 'footer';
        const renderer = sheets.current;
        const drawn: (Sheet & { z: number })[] = [];
        nodes.cards.forEach((card, index) => {
          const n = ROW_INDICES[index];
          const distance = Math.abs(n);
          const opening = easeInOutCubic(clamp((sinceReady - (n ? 580 + distance * 60 : 280)) / (n ? 380 : 460)));
          const follow = n ? easeInOutCubic(clamp((stack - (distance - 1) * 0.05) / 0.62)) : 1;
          const x = lerp(cx + n * 150 * k, ax, follow);
          const y = lerp(rowY, ay, follow);
          const width = lerp(cw, aw, follow);
          const height = lerp(ch, ah, follow);
          const asset = n ? loaderRowPicture(n) : current.asset;
          if (!asset) return;
          let opacity = 1;
          if (n) {
            opacity = 1 - smoothstep(clamp((follow - (cut ? 0.35 : 0.86)) / (cut ? 0.3 : 0.14)));
          } else if (landed) {
            opacity =
              target?.kind === 'process' || target?.kind === 'skills' || target?.soft
                ? 1 - smoothstep(clamp((frame.now - (current.landed ?? frame.now)) / 300))
                : 0;
          }
          let plain = 0;
          if (!n && target?.kind === 'process') {
            plain = smoothstep(clamp((flight - 0.3) / 0.55));
            card.image.style.opacity = String(1 - plain);
            if (card.plain) card.plain.style.opacity = plain > 0 ? '1' : '0';
            card.outline.forEach((edge, edgeIndex) => {
              edge.style.opacity = String(plain);
              edge.style.transform =
                edgeIndex < 2 ? `scaleY(${CARD_HEIGHT / height})` : `scaleX(${CARD_WIDTH / width})`;
            });
          }
          // The cards bend with their motion as they gather and fly, and lie flat once they land.
          const drape = drapes.current[index];
          if (drape) stepDrape(drape, x, y, Math.max(width, height), frame.now, n === 0 && landed);
          const cardCut = n === 0 && current.asset?.role === 'footer-portrait';
          const visible = opening > 0 && opacity > 0;
          if (renderer && drape && visible && card.image.src === asset.src && renderer.ready(card.image)) {
            if (card.outer.style.visibility !== 'hidden') card.outer.style.visibility = 'hidden';
            drawn.push({
              z: 50 - Math.abs(n),
              image: card.image,
              x: x - width / 2,
              y: y - height / 2,
              width,
              height,
              crop: cardCrop(asset, width, height, cardCut),
              flow: drape.flow,
              bend: drape.bend,
              phase: drape.phase,
              opacity,
              tone: card.outer.classList.contains('cin-loader-color') ? 1 : 0,
              pictureOpacity: 1 - plain,
              back:
                plain > 0 ? [7 / 255, 7 / 255, 7 / 255, 1] : cardCut ? [0, 0, 0, 0] : [17 / 255, 17 / 255, 17 / 255, 1],
              outline: plain,
              open: opening,
              openDown: n === 0,
              radius: cardCut ? 0 : 2
            });
            return;
          }
          if (card.outer.style.visibility === 'hidden') card.outer.style.visibility = '';
          placeCard(card, asset, { x, y, width, height }, opening, n === 0, cardCut, opacity);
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
        let opacity = sinceReady < 0 ? 0 : 1;
        if (target?.mark) {
          mx = lerp(cx, target.rect.x + (target.mark.x - target.rect.x) * HANDOFF_ZOOM, flightEase);
          my = lerp(row, target.rect.y + (target.mark.y - target.rect.y) * HANDOFF_ZOOM, flightEase);
          markScale = lerp(1, (target.mark.height / markSize) * HANDOFF_ZOOM, flightEase);
          opacity = landed ? 0 : 1;
        } else if (current.flight !== undefined) {
          opacity = 1 - smoothstep(clamp(stack / 0.6));
          my = row - 14 * k * smoothstep(stack);
        }
        nodes.mark.style.opacity = String(opacity);
        nodes.mark.style.transform = `translate(${mx.toFixed(1)}px,${my.toFixed(1)}px) translate(-50%,-50%) scale(${(markScale * k).toFixed(4)},${(Math.max(0.02, formation) * markScale * k).toFixed(4)})`;
        if (landed && target) {
          nodes.background.style.opacity = '0';
          openWindow(nodes, target, frame, easeInOutCubic(reveal), k);
          const zoom = lerp(HANDOFF_ZOOM, 1, easeOutExpo(reveal));
          onOpening(target, zoom > 1.0005 ? Number(zoom.toFixed(4)) : 1);
        }
        return landed && reveal >= 1 ? settle() : true;
      }
    }),
    [destination, onLand, onOpening, onSettle]
  );

  return (
    <div className="cin-loader" ref={root}>
      <div className="cin-loader-bg" />
      {WINDOW_CORNERS.map((corner) => (
        <div className="cin-loader-mask" key={corner} />
      ))}
      {WINDOW_CORNERS.map((corner) => (
        <div className={`cin-loader-corner cin-loader-${corner}`} key={corner} />
      ))}
      <div className="cin-loader-line" />
      {ROW_INDICES.map((n) => (
        <div className="cin-loader-card" style={{ zIndex: 50 - Math.abs(n) }} key={n}>
          <div className="cin-loader-clip">
            {n === 0 && (
              <>
                <div className="cin-loader-plain" />
                {WINDOW_CORNERS.map((edge, index) => (
                  <div className="cin-loader-outline" data-edge={index} key={edge} />
                ))}
              </>
            )}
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
