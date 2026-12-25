import type { Task } from '@/lib/cinematic/pieces';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { createViewport, fitStage } from '@/lib/cinematic/stage';
import type { StageGeometry } from '@/lib/cinematic/types';

import type { LoaderRect } from './loader/destination';

// Small DOM helpers the home film shares between its loop, its project overlay and its keyboard paths.

const FOCUS_WAIT_MS = 2500;
const FOCUS_HELD_MS = 300;

/** Whether an element can take focus now: not inert, not hidden, laid out. */
const canTakeFocus = (element: HTMLElement) =>
  !element.closest('[inert]') &&
  getComputedStyle(element).visibility !== 'hidden' &&
  element.getClientRects().length > 0;

/**
 * Focus an element as soon as it can take focus, and see that it keeps it. After a jump the film reveals its
 * controls over a few hundred milliseconds, and one still on its way can be hidden again a frame later, which drops
 * the focus it was given. It gives up when the visitor moves focus first.
 */
export function focusWhenReady(target: () => HTMLElement | null | undefined) {
  const start = performance.now();
  const before = document.activeElement;
  let heldSince = 0;
  const attempt = () => {
    const now = performance.now();
    const focused = document.activeElement;
    const element = target();
    if (element && focused === element) {
      heldSince ||= now;
      if (now - heldSince > FOCUS_HELD_MS) return;
    } else {
      if (focused && focused !== before && focused !== document.body) return;
      heldSince = 0;
      if (element && canTakeFocus(element)) element.focus({ preventScroll: true });
    }
    if (now - start < FOCUS_WAIT_MS) requestAnimationFrame(attempt);
  };
  requestAnimationFrame(attempt);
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

/** A page that is on the move is looked at again after so long, and after so long altogether the work no longer waits. */
const STILL_MS = 120;
const PATIENCE_MS = 3000;

/**
 * Run tasks one at a time while the page is idle, starting after a delay. Each task is one piece of work the film
 * would otherwise do on the frame that first needs it. `calm` ones wait for a while until nobody scrolls. A page that
 * is never idle does each task `within` so many ms all the same. Returns a cancel.
 */
export function whenIdle(tasks: readonly Task[], delay: number, { calm = false, within = 2000 } = {}): () => void {
  const queue = [...tasks];
  let place = window.scrollY;
  let waited = calm ? 0 : PATIENCE_MS;
  let cancelled = false;
  let timer = 0;
  let idle = 0;
  const next = () => {
    if (cancelled) return;
    if (place !== window.scrollY && waited < PATIENCE_MS) {
      place = window.scrollY;
      waited += STILL_MS;
      timer = window.setTimeout(next, STILL_MS);
      return;
    }
    const task = queue.shift();
    if (!task) return;
    const run = () => {
      if (cancelled) return;
      const rest = task();
      if (rest) queue.unshift(rest);
      next();
    };
    // Safari has no idle callbacks; a short timer is the nearest it has.
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(run, { timeout: within });
    else timer = window.setTimeout(run, Math.min(50, within));
  };
  timer = window.setTimeout(next, delay);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    if (idle) cancelIdleCallback(idle);
  };
}
