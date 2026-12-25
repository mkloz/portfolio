import './negative.css';

import type { Point } from '@/lib/cinematic/types';
import { reducedMotion } from '@/lib/media';
import { findSecret } from '@/lib/secrets';

import { keepNegative, negative } from './switches';

// Every film has a negative. A white layer over everything, blended as a difference, turns the site to its own; it
// opens in a circle from where it was asked for, and closes on where it is asked away, like an iris.
const IRIS_MS = 1000;
const IRIS_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

let layer: HTMLElement | null = null;
let iris: Animation | null = null;

/** An open dialog is above every z-index. The layer joins it there and goes back on top whenever another opens. */
const raise = () => {
  if (!layer?.isConnected || typeof layer.showPopover !== 'function' || !document.querySelector('dialog[open]')) return;
  if (layer.matches(':popover-open')) layer.hidePopover();
  layer.setAttribute('popover', 'manual');
  layer.showPopover();
};
const dialogs = new MutationObserver(raise);

const mount = () => {
  if (layer) return layer;
  layer = document.createElement('div');
  layer.className = 'negative';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  raise();
  dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  return layer;
};

const settle = () => {
  iris?.cancel();
  iris = null;
  if (negative.get()) return;
  dialogs.disconnect();
  layer?.remove();
  layer = null;
};

const colourBrowser = (on: boolean) => {
  document.documentElement.toggleAttribute('data-negative', on);
  // The bar a phone's browser draws round the page follows.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#ffffff' : '#000000');
};

/** Turned while the iris is still moving, it goes back from where it is. */
const turn = (on: boolean, from: Point) => {
  const sheet = mount();
  if (reducedMotion()) {
    settle();
    return;
  }
  if (iris) {
    iris.reverse();
    return;
  }
  const reach = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y));
  const at = `at ${from.x.toFixed(1)}px ${from.y.toFixed(1)}px`;
  iris = sheet.animate([{ clipPath: `circle(0px ${at})` }, { clipPath: `circle(${Math.ceil(reach) + 1}px ${at})` }], {
    duration: IRIS_MS,
    easing: IRIS_EASE,
    fill: 'both',
    direction: on ? 'normal' : 'reverse'
  });
  iris.onfinish = settle;
};

/** Show the site as its negative, or as itself again, from a point in the window. */
export function toggleNegative(from: Point = { x: innerWidth / 2, y: innerHeight / 2 }) {
  const on = !negative.get();
  negative.set(on);
  keepNegative(on);
  colourBrowser(on);
  turn(on, from);
  findSecret('negative');
}

/** The visit's negative, on a page that has just loaded: there at once. */
export function restoreNegative() {
  if (negative.get()) return;
  negative.set(true);
  colourBrowser(true);
  mount();
}
