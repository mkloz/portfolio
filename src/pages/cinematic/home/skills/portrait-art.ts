import { dampingFactor, easeInOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { FrameTiming, Point } from '@/lib/cinematic/types';

import { ATLAS_FONT_SIZE, ATLAS_HEIGHT, type GlyphAtlas, RIBBON_FONT_SIZE } from './glyph-atlas';
import { PORTRAIT_LANDING, PORTRAIT_LINE, type PortraitLetters, portraitPhoto } from './portrait-letters';
import type { CanvasFit } from './ribbon-art';
import { pathSample, type Ribbon, samplePath } from './ribbon-paths';

const CACHE_MARGIN = 30;
const REVEAL_FEATHER = 110;
/** Every letter has landed by then; from there the portrait is drawn from a cache. */
export const GATHER_COMPLETE = K.gather[0] + 0.31 + PORTRAIT_LANDING;
const PHOTO_CENTER_X = 720;
/** Where the photo forms from, and where the letters come back from when the footer's toggle asks for them. */
const FACE = { x: PHOTO_CENTER_X, y: portraitPhoto.y + portraitPhoto.height * 0.42 };
const PHOTO_REVEAL_FLOOR = 0.002;
// The reveal's last stretch towards fully shown moves its feathered edge by under a couple of pixels; it ends there,
// so a resting pointer does not keep the canvas redrawing for seconds of change nobody can see.
const PHOTO_REVEAL_CEILING = 0.998;
const rasterBounds = {
  x: portraitPhoto.x - CACHE_MARGIN,
  y: portraitPhoto.y - CACHE_MARGIN,
  width: portraitPhoto.width + CACHE_MARGIN * 2,
  height: portraitPhoto.height + CACHE_MARGIN * 2
};
/** The letters are the photo with only the letters left of it: this much lighter than it, as so much of it is gone, over
 * this much of the photo itself. None is darker than this. */
const LIGHTER = 0.6;
const LEAST = 0.09;
const UNDER = 0.17;

export interface PortraitReveal {
  amount: number;
  x: number;
  y: number;
  pointerAmount: number;
  locked: boolean;
}

/** A canvas over a part of the screen's own, in whole device pixels, so that what is drawn on it goes back one to one
 * and as sharp as if it were drawn there. */
interface Raster {
  readonly left: number;
  readonly top: number;
}
const rasterOf = (fit: CanvasFit): Raster => ({
  left: Math.floor(rasterBounds.x * fit.scale + fit.x),
  top: Math.floor(rasterBounds.y * fit.scale + fit.y)
});
function rasterCanvas(fit: CanvasFit) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(rasterBounds.width * fit.scale) + 2;
  canvas.height = Math.ceil(rasterBounds.height * fit.scale) + 2;
  return canvas;
}
const toStage = (context: CanvasRenderingContext2D, fit: CanvasFit, { left, top }: Raster = { left: 0, top: 0 }) =>
  context.setTransform(fit.scale, 0, 0, fit.scale, fit.x - left, fit.y - top);
/** Puts a raster back in its place, on a context in stage units. */
function drawRaster(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  { left, top }: Raster,
  fit: CanvasFit
) {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.drawImage(canvas, left, top);
  toStage(context, fit);
}

export interface PortraitCache extends Raster {
  readonly letters: HTMLCanvasElement;
  readonly letterMask: HTMLCanvasElement;
  /** The photo over its cutout, which hides the footer's mark behind it. */
  readonly photo: HTMLCanvasElement | null;
}

/**
 * The letters that have landed while the portrait gathers. A landed letter holds still, so it is taken from the finished
 * portrait once, as it lands, and the canvas is drawn whole each frame; only the letters still in flight are drawn one
 * by one.
 */
export interface GatherCache extends Raster {
  readonly canvas: HTMLCanvasElement;
  readonly context: CanvasRenderingContext2D;
  /** How many letters, in landing order, the canvas holds. */
  drawn: number;
}

export function createGatherCache(fit: CanvasFit): GatherCache | null {
  if (fit.scale <= 0) return null;
  const canvas = rasterCanvas(fit);
  const context = canvas.getContext('2d');
  return context && { canvas, context, ...rasterOf(fit), drawn: 0 };
}

export function releaseGatherCache(cache: GatherCache) {
  cache.canvas.width = 0;
}

/** A letter where it lands, in stage units on a context set to stage units. */
function drawLandedLetter(context: CanvasRenderingContext2D, atlas: GlyphAtlas, portrait: PortraitLetters, i: number) {
  const glyph = atlas.glyphs.get(portrait.chars[i]);
  if (!glyph) return;
  const size = portrait.size / ATLAS_FONT_SIZE;
  const width = glyph.width * size;
  const height = ATLAS_HEIGHT * size;
  context.drawImage(
    atlas.white,
    glyph.x,
    0,
    glyph.width,
    ATLAS_HEIGHT,
    portrait.x[i] - width / 2,
    portrait.y[i] - height / 2,
    width,
    height
  );
}

/** How many letters, in landing order, have landed by scene time t. */
function landedBy(portrait: PortraitLetters, t: number) {
  let low = 0;
  let high = portrait.count;
  while (low < high) {
    const middle = (low + high) >> 1;
    const start = K.gather[0] + portrait.delay[portrait.order[middle]];
    if (t >= start + PORTRAIT_LANDING) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Bring the gathering canvas to the letters landed by t: new ones are added; scrolling back draws it again. */
function gatherTo(
  cache: GatherCache,
  finished: HTMLCanvasElement,
  portrait: PortraitLetters,
  t: number,
  fit: CanvasFit
) {
  const { canvas, context, left, top } = cache;
  const landed = landedBy(portrait, t);
  if (landed < cache.drawn) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    cache.drawn = 0;
  }
  for (let k = cache.drawn; k < landed; k++) {
    const i = portrait.order[k];
    // Its own piece of the line, in whole pixels, so that the pieces meet without a seam.
    const [from, to] = [-1, 1].map((side) =>
      Math.round((portrait.x[i] + (side * portrait.width[i]) / 2) * fit.scale + fit.x - left)
    );
    const [above, below] = [-1, 1].map((side) =>
      Math.round((portrait.y[i] + (side * PORTRAIT_LINE) / 2) * fit.scale + fit.y - top)
    );
    context.drawImage(finished, from, above, to - from, below - above, from, above, to - from, below - above);
  }
  cache.drawn = landed;
  return landed;
}

export function makeSilhouette(photo: HTMLImageElement) {
  const silhouette = document.createElement('canvas');
  silhouette.width = photo.naturalWidth;
  silhouette.height = photo.naturalHeight;
  const context = silhouette.getContext('2d');
  if (!context) return null;
  context.drawImage(photo, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = '#000';
  context.fillRect(0, 0, silhouette.width, silhouette.height);
  return silhouette;
}

/** The photo as light as it has to be for its letters alone to look like it. */
function lightened(photo: HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'lighter';
  context.globalAlpha = LIGHTER;
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  // The dark parts have letters too.
  context.globalCompositeOperation = 'source-atop';
  context.globalAlpha = LEAST;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The photo at the size and in the place it is shown: from the picture itself it would be unpacked and scaled for every
 * frame that shows it. */
function photoRaster(photo: HTMLImageElement, silhouette: HTMLCanvasElement, fit: CanvasFit, place: Raster) {
  const canvas = rasterCanvas(fit);
  const context = canvas.getContext('2d');
  if (!context) return null;
  toStage(context, fit, place);
  const { x, y, width, height } = portraitPhoto;
  context.drawImage(silhouette, x, y, width, height);
  context.drawImage(photo, x, y, width, height);
  return canvas;
}

export function buildPortraitCache(
  portrait: PortraitLetters,
  atlas: GlyphAtlas,
  fit: CanvasFit,
  photo: HTMLImageElement | null,
  silhouette: HTMLCanvasElement | null
): PortraitCache | null {
  if (fit.scale <= 0) return null;
  const letters = rasterCanvas(fit);
  const letterMask = rasterCanvas(fit);
  const context = letters.getContext('2d');
  if (!context) return null;
  const place = rasterOf(fit);
  toStage(context, fit, place);
  const { x, y, width, height } = portraitPhoto;
  const light = photo && lightened(photo, width * fit.scale, height * fit.scale);
  for (let i = 0; i < portrait.count; i++) {
    if (!light) context.globalAlpha = portrait.alpha[i];
    drawLandedLetter(context, atlas, portrait, i);
  }
  if (photo && light && silhouette) {
    context.globalCompositeOperation = 'source-in';
    context.drawImage(light, x, y, width, height);
    light.width = 0;
    context.globalCompositeOperation = 'destination-over';
    context.globalAlpha = UNDER;
    context.drawImage(photo, x, y, width, height);
    context.globalAlpha = 1;
    context.drawImage(silhouette, x, y, width, height);
  }
  return { ...place, letters, letterMask, photo: photo && silhouette && photoRaster(photo, silhouette, fit, place) };
}

export function releasePortraitCache(cache: PortraitCache) {
  cache.letters.width = 0;
  cache.letterMask.width = 0;
  if (cache.photo) cache.photo.width = 0;
}

/**
 * The letters coming back under the pointer (reveal.amount, 0 to 1), once the portrait has turned into the photo. Over
 * the photo they grow out from the pointer and follow it; the footer's toggle brings them back from the face.
 */
/** How far the landed letter portrait has turned into the photo at scene time t, 0 to 1. */
export const photoFormed = (t: number) => segmentProgress(t, ...K.toPhoto);

export function updatePortraitReveal(
  reveal: PortraitReveal,
  t: number,
  pointer: Point,
  pointerOn: boolean,
  frame: FrameTiming
) {
  const { dt, reducedMotion } = frame;
  const formed = t >= K.toPhoto[1];
  const pointerActive = pointerOn && formed && !reducedMotion;
  const follow = reducedMotion ? 1 : dampingFactor(dt, 9);
  reveal.pointerAmount += ((pointerActive ? 1 : 0) - reveal.pointerAmount) * follow;
  if (!formed) {
    reveal.amount = 0;
    return false;
  }

  const photo = portraitPhoto;
  const pointerOver =
    reveal.pointerAmount > 0.01 &&
    pointer.x > photo.x - 20 &&
    pointer.x < photo.x + photo.width + 20 &&
    pointer.y > photo.y + 20 &&
    pointer.y < photo.y + photo.height;
  const over = pointerOver || reveal.locked;
  if (reveal.locked && !pointerOver) {
    if (reveal.amount < 0.02) {
      reveal.x = FACE.x;
      reveal.y = FACE.y;
    }
  } else if (over) {
    if (reveal.amount < 0.02) {
      reveal.x = pointer.x;
      reveal.y = pointer.y;
    } else {
      reveal.x += (pointer.x - reveal.x) * follow;
      reveal.y += (pointer.y - reveal.y) * follow;
    }
  }
  const target = over ? 1 : 0;
  const rate = over ? 1.15 : 2.4;
  reveal.amount += (target - reveal.amount) * (reducedMotion ? 1 : dampingFactor(dt, rate));
  if (reveal.amount < PHOTO_REVEAL_FLOOR) reveal.amount = 0;
  if (target === 1 && reveal.amount > PHOTO_REVEAL_CEILING) reveal.amount = 1;
  return (
    reveal.amount !== target ||
    (pointerOver && (Math.abs(pointer.x - reveal.x) > 0.05 || Math.abs(pointer.y - reveal.y) > 0.05)) ||
    (pointerActive && reveal.pointerAmount <= 0.01)
  );
}

/** Take the letters away inside a circle, or leave them only there; either way its edge is soft. */
function mask(
  context: CanvasRenderingContext2D,
  mode: 'destination-in' | 'destination-out',
  x: number,
  y: number,
  radius: number,
  scale: number
) {
  const gradient = context.createRadialGradient(
    x,
    y,
    Math.max(0, radius - REVEAL_FEATHER) * scale,
    x,
    y,
    Math.max(1, radius) * scale
  );
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = mode;
  context.fillStyle = gradient;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalCompositeOperation = 'source-over';
}

/** The letters with the part of them gone that is the photo already, on their own canvas. */
function maskLetters(cache: PortraitCache, fit: CanvasFit, { x, y }: Point, share: number, forming: boolean) {
  const { letters, letterMask, left, top } = cache;
  const context = letterMask.getContext('2d');
  if (!context) return false;
  const photo = portraitPhoto;
  const right = photo.x + photo.width;
  const bottom = photo.y + photo.height;
  const fullRadius =
    Math.max(
      Math.hypot(x - photo.x, y - photo.y),
      Math.hypot(x - right, y - photo.y),
      Math.hypot(x - photo.x, y - bottom),
      Math.hypot(x - right, y - bottom)
    ) + 60;
  context.clearRect(0, 0, letterMask.width, letterMask.height);
  context.drawImage(letters, 0, 0);
  mask(
    context,
    forming ? 'destination-out' : 'destination-in',
    x * fit.scale + fit.x - left,
    y * fit.scale + fit.y - top,
    Math.pow(share, 1.5) * fullRadius,
    fit.scale
  );
  return true;
}

/**
 * The landed portrait. It is letters until the page scrolls on (formed 0), then turns into the photo from the face
 * outward (formed 0 to 1). Once it is the photo, the letters come back under the pointer (reveal.amount). The photo
 * lies whole under what is left of the letters: they are as solid as it is.
 */
function paintLandedPortrait(
  context: CanvasRenderingContext2D,
  cache: PortraitCache,
  fit: CanvasFit,
  reveal: PortraitReveal,
  formed: number
) {
  context.globalAlpha = 1;
  const { photo, letters, letterMask } = cache;
  if (formed <= 0 || !photo) {
    drawRaster(context, letters, cache, fit);
    return;
  }
  drawRaster(context, photo, cache, fit);
  const forming = formed < 1;
  const share = forming ? formed : reveal.amount;
  if (share > 0 && maskLetters(cache, fit, forming ? FACE : reveal, share, forming))
    drawRaster(context, letterMask, cache, fit);
}

/**
 * Draw all of it once where nobody sees it. A canvas drawn ahead is only a list of what to draw until it is used, and
 * the photo is not unpacked before then: left to the scroll, all of that came due on the frame the letters set off.
 */
export function rehearsePortrait(cache: PortraitCache, gathered: GatherCache | null, fit: CanvasFit) {
  if (!maskLetters(cache, fit, FACE, 0.5, true)) return;
  const context = cache.letterMask.getContext('2d');
  if (cache.photo) context?.drawImage(cache.photo, 0, 0);
  if (!gathered) return;
  gathered.context.drawImage(cache.letterMask, 0, 0);
  gathered.context.clearRect(0, 0, gathered.canvas.width, gathered.canvas.height);
}

export function paintPortrait(
  context: CanvasRenderingContext2D,
  atlas: GlyphAtlas,
  fit: CanvasFit,
  portrait: PortraitLetters,
  ribbons: readonly Ribbon[],
  t: number,
  cache: PortraitCache | null,
  reveal: PortraitReveal,
  gathered: GatherCache | null
) {
  if (t <= K.gather[0]) return;
  if (t >= GATHER_COMPLETE && cache) {
    paintLandedPortrait(context, cache, fit, reveal, photoFormed(t));
    return;
  }
  const first = gathered && cache ? gatherTo(gathered, cache.letters, portrait, t, fit) : 0;
  if (gathered && first > 0) drawRaster(context, gathered.canvas, gathered, fit);
  const sample = pathSample();
  let turned = false;
  for (let k = first; k < portrait.count; k++) {
    const i = portrait.order[k];
    const start = K.gather[0] + portrait.delay[i];
    const travel = segmentProgress(t, start, start + PORTRAIT_LANDING);
    // In landing order every later letter sets off later still.
    if (travel <= 0) break;
    const eased = easeInOutCubic(travel);
    const glyph = atlas.glyphs.get(portrait.chars[i]);
    if (!glyph) continue;

    let x = portrait.x[i];
    let y = portrait.y[i];
    let angle = 0;
    let { size } = portrait;
    let alpha = portrait.alpha[i];
    if (eased < 1) {
      const ribbon = ribbons[portrait.ribbon[i]];
      samplePath(ribbon, portrait.distance[i] * ribbon.length, sample);
      const sx = sample.x - Math.sin(sample.angle) * portrait.spread[i];
      const sy = sample.y + Math.cos(sample.angle) * portrait.spread[i];
      const cx = lerp(sx, x, 0.25);
      const cy = Math.max(sy, y) + 150;
      const u = 1 - eased;
      x = u * u * sx + 2 * u * eased * cx + eased * eased * x;
      y = u * u * sy + 2 * u * eased * cy + eased * eased * y;
      angle = sample.angle * u;
      size = lerp(RIBBON_FONT_SIZE * 0.6, size, eased);
      alpha = lerp(0.9, alpha, eased) * segmentProgress(travel, 0, 0.12);
    }

    // A letter only just setting off is too faint to see.
    if (alpha < 0.004) continue;
    const scale = size / ATLAS_FONT_SIZE;
    context.globalAlpha = alpha;
    if (angle) {
      // Each turned letter sets its own transform; the stage's comes back once, when a letter or the end needs it.
      const cosine = Math.cos(angle) * scale * fit.scale;
      const sine = Math.sin(angle) * scale * fit.scale;
      context.setTransform(cosine, sine, -sine, cosine, x * fit.scale + fit.x, y * fit.scale + fit.y);
      turned = true;
      context.drawImage(
        atlas.white,
        glyph.x,
        0,
        glyph.width,
        ATLAS_HEIGHT,
        -glyph.width / 2,
        -ATLAS_HEIGHT / 2,
        glyph.width,
        ATLAS_HEIGHT
      );
    } else {
      if (turned) toStage(context, fit);
      turned = false;
      const width = glyph.width * scale;
      const height = ATLAS_HEIGHT * scale;
      context.drawImage(
        atlas.white,
        glyph.x,
        0,
        glyph.width,
        ATLAS_HEIGHT,
        x - width / 2,
        y - height / 2,
        width,
        height
      );
    }
  }
  if (turned) toStage(context, fit);
  context.globalAlpha = 1;
}
