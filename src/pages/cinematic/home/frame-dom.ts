import type { CSSProperties } from 'react';

type Paintable = HTMLElement | SVGElement;

const styleCache = new WeakMap<Paintable, Map<string, string>>();
const attributeCache = new WeakMap<Element, Map<string, string>>();

export function style(element: Paintable, key: keyof CSSProperties, value: string) {
  let cache = styleCache.get(element);
  if (!cache) {
    cache = new Map();
    styleCache.set(element, cache);
  }
  if (cache.get(key) !== value) {
    cache.set(key, value);
    // CSSProperties also accepts numeric values for positions; painters always supply units.
    Object.assign(element.style, { [key]: value });
  }
}

export function attribute(element: Element, key: string, value: string | number) {
  const text = String(value);
  let cache = attributeCache.get(element);
  if (!cache) {
    cache = new Map();
    attributeCache.set(element, cache);
  }
  if (cache.get(key) !== text) {
    cache.set(key, text);
    element.setAttribute(key, text);
  }
}

export function opacity(element: Paintable, value: number) {
  const rounded = Math.round(value * 1000) / 1000;
  style(element, 'opacity', String(rounded));
  style(element, 'visibility', rounded > 0.002 ? 'visible' : 'hidden');
}

/** Setting `inert` again to the value it has still invalidates the element's style, so only a change is written. */
export function setInert(element: HTMLElement, value: boolean) {
  if (element.inert !== value) element.inert = value;
}

/**
 * Lays out what is hidden with `content-visibility` ahead of time, a part for each piece of work: left to the scroll, all
 * of it came due on the frame that shows it.
 */
export const layOutAhead = (host: HTMLElement, parts: readonly HTMLElement[]) =>
  parts.map((_, i) => () => {
    if (host.style.contentVisibility !== 'hidden') return;
    const later = parts.slice(i + 1);
    for (const part of later) part.style.contentVisibility = 'hidden';
    style(host, 'contentVisibility', 'visible');
    void host.offsetHeight;
    style(host, 'contentVisibility', 'hidden');
    for (const part of later) part.style.contentVisibility = '';
  });

export function resizeCanvas(canvas: HTMLCanvasElement, width: number, height: number, density: number) {
  const w = Math.round(width * density);
  const h = Math.round(height * density);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

export function required<ElementType extends Element>(root: ParentNode, selector: string) {
  const element = root.querySelector<ElementType>(selector);
  if (!element) throw new Error('Missing process element ' + selector);
  return element;
}

export function all<ElementType extends Element>(root: ParentNode, selector: string): ElementType[] {
  return Array.from(root.querySelectorAll<ElementType>(selector));
}
