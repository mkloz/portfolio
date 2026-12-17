import { clamp } from '@/lib/cinematic/easing';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { createViewport, fitStage } from '@/lib/cinematic/stage';
import type { StageGeometry } from '@/lib/cinematic/types';

import type { LoaderRect } from './loader/destination';

// Small DOM helpers the home film shares between its loop, its project overlay and its keyboard paths.

const FOCUS_WAIT_MS = 1500;

/** Whether an element can take focus now: not inert, not hidden, laid out. */
const canTakeFocus = (element: HTMLElement) =>
  !element.closest('[inert]') &&
  getComputedStyle(element).visibility !== 'hidden' &&
  element.getClientRects().length > 0;

/**
 * Focus an element as soon as it can take focus. After a jump the film reveals its controls over a few hundred
 * milliseconds, so focusing on the next frame can hit an inert link and leave focus on the page itself.
 */
export function focusWhenReady(target: () => HTMLElement | null | undefined) {
  const start = performance.now();
  const attempt = () => {
    const element = target();
    if (element && canTakeFocus(element)) {
      element.focus({ preventScroll: true });
      if (document.activeElement === element) return;
    }
    if (performance.now() - start < FOCUS_WAIT_MS) requestAnimationFrame(attempt);
  };
  requestAnimationFrame(attempt);
}

/** The opacity an element shows with, its ancestors' included. */
export function shownOpacity(element: Element) {
  let value = 1;
  for (let node: Element | null = element; node; node = node.parentElement)
    value *= Number(getComputedStyle(node).opacity);
  return value;
}

/** Scale the film or the project page out of the loader's window; `origin` null clears it. */
export function scaleFrom(
  node: HTMLElement | null | undefined,
  origin: { x: number; y: number } | null,
  scale: number
) {
  if (!node) return;
  node.style.transformOrigin = origin ? `${origin.x.toFixed(1)}px ${origin.y.toFixed(1)}px` : '';
  node.style.transform = scale === 1 ? '' : `scale(${scale})`;
}

/** Fade an element's opacity over `duration`; returns a cancel function. */
export function fade(element: HTMLElement, from: number, to: number, duration: number, done: () => void) {
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const progress = clamp((now - start) / duration);
    element.style.opacity = String(from + (to - from) * progress);
    if (progress < 1) frame = requestAnimationFrame(step);
    else done();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/** The visible area without the scrollbar, as the prototype measures it. */
export function viewportGeometry(): StageGeometry {
  const root = document.documentElement;
  return fitStage(
    createViewport(root.clientWidth || innerWidth, root.clientHeight || innerHeight, devicePixelRatio || 1)
  );
}

/** 'active' wins; otherwise the earliest deadline; nothing parks the loop. */
export function earliest(...demands: FrameDemand[]): FrameDemand {
  let next: number | undefined;
  for (const demand of demands) {
    if (demand === 'active') return 'active';
    if (typeof demand === 'number' && (next === undefined || demand < next)) next = demand;
  }
  return next;
}

export const loaderRect = (box: DOMRect, radius: number): LoaderRect => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
  width: box.width,
  height: box.height,
  radius
});

/**
 * Run tasks one at a time while the page is idle, starting after a delay. Each task is one piece of work the film
 * would otherwise do on the frame that first needs it. Returns a cancel.
 */
export function whenIdle(tasks: readonly (() => void)[], delay: number): () => void {
  const queue = [...tasks];
  let cancelled = false;
  let timer = 0;
  let idle = 0;
  const next = () => {
    const task = queue.shift();
    if (cancelled || !task) return;
    const run = () => {
      if (cancelled) return;
      task();
      next();
    };
    // Safari has no idle callbacks; a short timer is the nearest it has.
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(run, { timeout: 2000 });
    else timer = window.setTimeout(run, 50);
  };
  timer = window.setTimeout(next, delay);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    if (idle) cancelIdleCallback(idle);
  };
}
