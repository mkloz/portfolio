import './glass.css';

import type { Outline } from './outline';
import { boxOf, type Quad, shiftBy } from './quad';

/**
 * Clear glass over the page: what is under it bends toward its rim, and nothing else changes; it has no colour of its
 * own and no shine. The browser does the bending (a displacement map in `backdrop-filter`), so it works over anything,
 * text, pictures and canvases alike. Only Chromium draws that; elsewhere the glass is a thin clear sheet with the same
 * rim.
 */
const refracts = typeof navigator !== 'undefined' && /Chrom(e|ium)\//.test(navigator.userAgent);

export interface GlassLook {
  /** How far in from the rim the glass bends, in pixels. */
  readonly depth: number;
  /** How much farther in the rim reaches for what it shows, in pixels. */
  readonly bend: number;
  /** How much larger the middle shows what is under it: 0.06 for six hundredths. */
  readonly swell?: number;
  /** The browser takes whole pixels when it bends, which leaves steps in small letters: this smooths them, in pixels. */
  readonly soft?: number;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The map is drawn at this share of the glass's size; it is smooth, so the browser can enlarge it. */
const MAP_SCALE = 0.5;
const MAP_MOST = 420;

export interface GlassFilter {
  /** Bend as a rounded rectangle of this shape does, turned by `angle`. The browser bends along the window's own axes,
   * so a turned shape is drawn turned, in the box round it. */
  shape(width: number, height: number, radius: number, look: GlassLook, angle?: number): void;
  /** The same for a sheet turned in space, from its corners: it bends towards the sides as they are seen. */
  sheet(corners: Quad, radius: number, look: GlassLook): void;
  /** The same for an outline of any shape. */
  outline(outline: Outline, look: GlassLook): void;
  /** Stretch the shape it has to this size, while the glass is on its way there. The element may lack this much of it on
   * the left and at the top. */
  fit(width: number, height: number, cutX?: number, cutY?: number): void;
  dispose(): void;
}

/** Drawn once for each shape: links share theirs, and the pointer goes back to its own. */
const maps = new Map<string, string>();
const MAPS_MOST = 60;
const keep = (key: string, url: string) => {
  if (maps.size >= MAPS_MOST) maps.delete(maps.keys().next().value ?? '');
  maps.set(key, url);
  return url;
};
/** The same for a map that is drawn only when it is not there yet. */
export const keepMap = (key: string, draw: () => string) => maps.get(key) ?? keep(key, draw());
/** A push of -1 to 1 as a level of colour. */
export const level = (push: number) => 127.5 - 127 * Math.max(-1, Math.min(1, push));

/** The size of the upright box round a shape that is turned. */
export const boxRound = (width: number, height: number, angle: number) => {
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  return [width * cos + height * sin, width * sin + height * cos] as const;
};

/** Red and green say how far away, across and down, each pixel is fetched from; grey stays in its own place. */
function drawMap(width: number, height: number, radius: number, { depth, bend, swell = 0 }: GlassLook, angle: number) {
  const key = [width, height, radius, depth, bend, swell, angle].join(' ');
  const known = maps.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  const [across, down] = boxRound(width, height, angle);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const scale = Math.min(MAP_SCALE, MAP_MOST / Math.max(across, down));
  const w = (canvas.width = Math.max(2, Math.round(across * scale)));
  const h = (canvas.height = Math.max(2, Math.round(down * scale)));
  const context = canvas.getContext('2d');
  if (!context) return '';
  const picture = context.createImageData(w, h);
  const { data } = picture;
  const [halfW, halfH] = [width / 2, height / 2];
  // It bends round a corner in one sweep, however sharp the corner is: a crease would show there otherwise.
  const round = Math.min(Math.max(radius, depth), halfW, halfH);
  const lift = bend ? swell / bend : 0;
  for (let j = 0; j < h; j++) {
    const boxY = ((j + 0.5) / h - 0.5) * down;
    for (let i = 0; i < w; i++) {
      const boxX = ((i + 0.5) / w - 0.5) * across;
      // Its own directions, along and across it.
      const x = boxX * cos + boxY * sin;
      const y = boxY * cos - boxX * sin;
      const outX = Math.max(0, Math.abs(x) - halfW + round);
      const outY = Math.max(0, Math.abs(y) - halfH + round);
      const out = Math.hypot(outX, outY);
      const slope = Math.max(0, Math.min(1, 1 - (round - out) / depth)) ** 2 / (out || 1);
      const pushX = outX * Math.sign(x) * slope + x * lift;
      const pushY = outY * Math.sign(y) * slope + y * lift;
      data.set([level(pushX * cos - pushY * sin), level(pushX * sin + pushY * cos), 128, 255], (j * w + i) * 4);
    }
  }
  context.putImageData(picture, 0, 0);
  return keep(key, canvas.toDataURL());
}

/** A sheet turns while the pointer is on it, so its map is drawn coarser, and again only when a corner has gone this
 * far. In pixels. */
const SHEET_SCALE = 0.3;
const SHEET_MOST = 220;
const SHEET_STEP = 5;

function drawSheet(corners: Quad, radius: number, { depth, bend }: GlassLook) {
  const box = boxOf(corners);
  const own = shiftBy(corners, -box.left, -box.top).map(({ x, y }) => ({
    x: Math.round(x / SHEET_STEP) * SHEET_STEP,
    y: Math.round(y / SHEET_STEP) * SHEET_STEP
  }));
  const key = ['sheet', ...own.flatMap(({ x, y }) => [x, y]), Math.round(radius), depth.toFixed(0), bend].join(' ');
  const known = maps.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  const scale = Math.min(SHEET_SCALE, SHEET_MOST / Math.max(box.width, box.height));
  const w = (canvas.width = Math.max(2, Math.round(box.width * scale)));
  const h = (canvas.height = Math.max(2, Math.round(box.height * scale)));
  const context = canvas.getContext('2d');
  if (!context) return '';
  const picture = context.createImageData(w, h);
  const { data } = picture;
  // Each side, and the way in from it.
  const middle = { x: own.reduce((sum, { x }) => sum + x, 0) / 4, y: own.reduce((sum, { y }) => sum + y, 0) / 4 };
  const sides = own.map((from, i) => {
    const to = own[(i + 1) % 4];
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const [x, y] = [(from.y - to.y) / length, (to.x - from.x) / length];
    const inward = (middle.x - from.x) * x + (middle.y - from.y) * y < 0 ? -1 : 1;
    return { from, x: x * inward, y: y * inward };
  });
  const round = Math.max(radius, depth);
  for (let j = 0; j < h; j++) {
    const y = ((j + 0.5) / h) * box.height;
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) / w) * box.width;
      let outX = 0;
      let outY = 0;
      for (const side of sides) {
        const out = Math.max(0, round - ((x - side.from.x) * side.x + (y - side.from.y) * side.y));
        outX -= side.x * out;
        outY -= side.y * out;
      }
      const out = Math.hypot(outX, outY);
      const slope = Math.max(0, Math.min(1, 1 - (round - out) / depth)) ** 2 / (out || 1);
      data.set([level(outX * slope), level(outY * slope), 128, 255], (j * w + i) * 4);
    }
  }
  context.putImageData(picture, 0, 0);
  return keep(key, canvas.toDataURL());
}

let made = 0;
/** Gives an element the filter, or null where the browser cannot bend the page or the visitor asked for no glass. */
export function createGlass(element: HTMLElement | null): GlassFilter | null {
  if (!element || !refracts || matchMedia('(prefers-reduced-transparency: reduce)').matches) return null;
  const id = `glass-${++made}`;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'glass-filter');
  const add = (name: string, attributes: Record<string, string | number>, parent: Element) => {
    const node = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    parent.append(node);
    return node;
  };
  const units = { filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse' };
  const filter = add('filter', { id, ...units, 'color-interpolation-filters': 'sRGB', x: 0, y: 0 }, svg);
  const image = add('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' }, filter);
  const channels = { xChannelSelector: 'R', yChannelSelector: 'G' };
  const bent = add('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', ...channels }, filter);
  const blur = add('feGaussianBlur', { stdDeviation: 0 }, filter);
  document.body.append(svg);
  element.style.setProperty('backdrop-filter', `url(#${id})`);
  const written = new Map<string, string>();
  const write = (node: Element, name: string, value: string) => {
    const key = `${node.localName} ${name}`;
    if (written.get(key) === value) return;
    written.set(key, value);
    node.setAttribute(name, value);
  };
  let look: GlassLook = { depth: 0, bend: 0 };
  /** The size the map was drawn for. */
  let full = [1, 1];

  return {
    fit(width, height, cutX = 0, cutY = 0) {
      for (const node of [filter, image]) {
        write(node, 'width', String(width));
        write(node, 'height', String(height));
      }
      write(image, 'x', String(-cutX));
      write(image, 'y', String(-cutY));
      // Smaller than its map, the glass bends less in proportion, or its rim would fold.
      const share = Math.min(1, width / full[0], height / full[1]);
      write(bent, 'scale', (2 * look.bend * share).toFixed(1));
    },
    shape(width, height, radius, next, angle = 0) {
      look = next;
      full = [...boxRound(width, height, angle)];
      write(image, 'href', drawMap(width, height, Math.min(radius, width / 2, height / 2), next, angle));
      write(blur, 'stdDeviation', String(next.soft ?? 0));
    },
    sheet(corners, radius, next) {
      look = next;
      const { width, height } = boxOf(corners);
      full = [width, height];
      write(image, 'href', drawSheet(corners, radius, next));
      write(blur, 'stdDeviation', String(next.soft ?? 0));
    },
    outline(outline, next) {
      look = next;
      full = [outline.width, outline.height];
      write(image, 'href', outline.map(next));
      write(blur, 'stdDeviation', String(next.soft ?? 0));
    },
    dispose: () => svg.remove()
  };
}

/** The outline of a glass, for `clip-path`: a rounded rectangle, or an ellipse when `radius` is below 0,
 * round a middle, with half its width and height, turned by `angle`. */
export function glassPath(x: number, y: number, width: number, height: number, radius: number, angle: number) {
  const rx = radius < 0 ? width : Math.min(radius, width, height);
  const ry = radius < 0 ? height : rx;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const at = (dx: number, dy: number) =>
    `${(x + dx * cos - dy * sin).toFixed(1)} ${(y + dx * sin + dy * cos).toFixed(1)}`;
  const corner = `A${rx.toFixed(1)} ${ry.toFixed(1)} ${((angle * 180) / Math.PI).toFixed(1)} 0 1 `;
  return `path("M${at(rx - width, -height)}L${at(width - rx, -height)}${corner}${at(width, ry - height)}L${at(width, height - ry)}${corner}${at(width - rx, height)}L${at(rx - width, height)}${corner}${at(-width, height - ry)}L${at(-width, ry - height)}${corner}${at(rx - width, -height)}Z")`;
}
