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

/** Text that changes as the film runs is written into the text node that is there. As a new node it made the browser
 * work out the styles of the whole page again, four and a half thousand elements, each time the count went up: the
 * page's `:has()` rules ask what an element holds. */
export function content(element: Element, value: string) {
  const { firstChild } = element;
  if (firstChild instanceof Text && firstChild === element.lastChild) {
    if (firstChild.data !== value) firstChild.data = value;
  } else element.textContent = value;
}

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
