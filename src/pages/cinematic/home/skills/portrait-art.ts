import { dampingFactor, easeInOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { FrameTiming, Point } from '@/lib/cinematic/types';

import { ATLAS_FONT_SIZE, ATLAS_HEIGHT, type GlyphAtlas, RIBBON_FONT_SIZE } from './glyph-atlas';
import { PORTRAIT_LANDING, portraitGrid, type PortraitLetters, portraitPhoto } from './portrait-letters';
import type { CanvasFit } from './ribbon-art';
import { type Ribbon, samplePath } from './ribbon-paths';

const CACHE_MARGIN = 30;
const REVEAL_FEATHER = 110;
const GATHER_COMPLETE = K.gather[0] + 0.31 + PORTRAIT_LANDING;
const PHOTO_CENTER_X = 720;
const PHOTO_REVEAL_FLOOR = 0.002;
// The reveal's last stretch towards fully shown moves its feathered edge by under a couple of pixels; it ends there,
// so a resting pointer does not keep the canvas redrawing for seconds of change nobody can see.
const PHOTO_REVEAL_CEILING = 0.998;
const rasterBounds = {
  x: portraitGrid.x - CACHE_MARGIN,
  y: portraitGrid.y - CACHE_MARGIN,
  width: portraitGrid.width + CACHE_MARGIN * 2,
  height: portraitGrid.height + CACHE_MARGIN * 2
};

export interface PortraitReveal {
  amount: number;
  x: number;
  y: number;
  pointerAmount: number;
  holdUntil: number;
  locked: boolean;
}

interface PortraitCache {
  readonly letters: HTMLCanvasElement;
  readonly letterMask: HTMLCanvasElement;
  readonly photoMask: HTMLCanvasElement;
}

/**
 * The letters that have landed while the portrait gathers. A landed letter holds still, so it is drawn here once, as
 * it lands, and the canvas is drawn whole each frame; only the letters still in flight are drawn one by one.
 */
export interface GatherCache {
  readonly canvas: HTMLCanvasElement;
  readonly context: CanvasRenderingContext2D;
  /** The canvas's top left corner on the screen's canvas, in whole device pixels, so it is drawn back one to one and
   * its letters stay as sharp as letters drawn straight onto the screen. */
  readonly left: number;
  readonly top: number;
  /** How many letters, in landing order, the canvas holds. */
  drawn: number;
}

export function createGatherCache(fit: CanvasFit): GatherCache | null {
  if (fit.scale <= 0) return null;
  const left = Math.floor(rasterBounds.x * fit.scale + fit.x);
  const top = Math.floor(rasterBounds.y * fit.scale + fit.y);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(rasterBounds.width * fit.scale) + 2;
  canvas.height = Math.ceil(rasterBounds.height * fit.scale) + 2;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.setTransform(fit.scale, 0, 0, fit.scale, fit.x - left, fit.y - top);
  return { canvas, context, left, top, drawn: 0 };
}

export function releaseGatherCache(cache: GatherCache) {
  cache.canvas.width = 0;
}

/** A letter where it lands, in stage units on a context set to stage units. */
function drawLandedLetter(context: CanvasRenderingContext2D, atlas: GlyphAtlas, portrait: PortraitLetters, i: number) {
  const glyph = atlas.glyphs.get(portrait.chars[i]);
  if (!glyph) return;
  const size = portrait.size[i] / ATLAS_FONT_SIZE;
  const width = glyph.width * size;
  const height = ATLAS_HEIGHT * size;
  context.globalAlpha = portrait.alpha[i];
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
function gatherTo(cache: GatherCache, atlas: GlyphAtlas, portrait: PortraitLetters, t: number) {
  const landed = landedBy(portrait, t);
  if (landed < cache.drawn) {
    cache.context.save();
    cache.context.setTransform(1, 0, 0, 1, 0, 0);
    cache.context.clearRect(0, 0, cache.canvas.width, cache.canvas.height);
    cache.context.restore();
    cache.drawn = 0;
  }
  for (let k = cache.drawn; k < landed; k++) drawLandedLetter(cache.context, atlas, portrait, portrait.order[k]);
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

export function buildPortraitCache(
  portrait: PortraitLetters,
  atlas: GlyphAtlas,
  scale: number,
  silhouette: HTMLCanvasElement | null
): PortraitCache | null {
  if (scale <= 0) return null;
  const letters = document.createElement('canvas');
  const letterMask = document.createElement('canvas');
  const photoMask = document.createElement('canvas');
  letters.width = letterMask.width = Math.ceil(rasterBounds.width * scale);
  letters.height = letterMask.height = Math.ceil(rasterBounds.height * scale);
  photoMask.width = Math.ceil(portraitPhoto.width * scale);
  photoMask.height = Math.ceil(portraitPhoto.height * scale);
  const context = letters.getContext('2d');
  if (!context) return null;
  context.setTransform(scale, 0, 0, scale, -rasterBounds.x * scale, -rasterBounds.y * scale);
  if (silhouette)
    context.drawImage(silhouette, portraitPhoto.x, portraitPhoto.y, portraitPhoto.width, portraitPhoto.height);
  for (let i = 0; i < portrait.count; i++) drawLandedLetter(context, atlas, portrait, i);
  return { letters, letterMask, photoMask };
}

export function releasePortraitCache(cache: PortraitCache) {
  cache.letters.width = 0;
  cache.letterMask.width = 0;
  cache.photoMask.width = 0;
}

export function updatePortraitReveal(
  reveal: PortraitReveal,
  t: number,
  pointer: Point,
  pointerOn: boolean,
  frame: FrameTiming
) {
  const { dt, now, reducedMotion } = frame;
  const pointerActive = pointerOn && t > K.gather[1] + 0.02 && !reducedMotion;
  const follow = reducedMotion ? 1 : dampingFactor(dt, 9);
  reveal.pointerAmount += ((pointerActive ? 1 : 0) - reveal.pointerAmount) * follow;
  if (t < GATHER_COMPLETE) return false;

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
      reveal.x = PHOTO_CENTER_X;
      reveal.y = photo.y + photo.height * 0.42;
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
  const rate = over ? 1.15 : now < reveal.holdUntil ? 0.95 : 2.4;
  reveal.amount += (target - reveal.amount) * (reducedMotion ? 1 : dampingFactor(dt, rate));
  if (reveal.amount < PHOTO_REVEAL_FLOOR) reveal.amount = 0;
  if (target === 1 && reveal.amount > PHOTO_REVEAL_CEILING) reveal.amount = 1;
  return (
    reveal.amount !== target ||
    (pointerOver && (Math.abs(pointer.x - reveal.x) > 0.05 || Math.abs(pointer.y - reveal.y) > 0.05)) ||
    (pointerActive && reveal.pointerAmount <= 0.01)
  );
}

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
  context.globalCompositeOperation = mode;
  context.fillStyle = gradient;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalCompositeOperation = 'source-over';
}

function paintLandedPortrait(
  context: CanvasRenderingContext2D,
  cache: PortraitCache,
  image: HTMLImageElement | null,
  silhouette: HTMLCanvasElement | null,
  scale: number,
  reveal: PortraitReveal
) {
  const bounds = rasterBounds;
  context.globalAlpha = 1;
  if (reveal.amount <= 0 || !image || !silhouette) {
    context.drawImage(cache.letters, bounds.x, bounds.y, bounds.width, bounds.height);
    return;
  }
  const photo = portraitPhoto;
  const letter = cache.letterMask.getContext('2d');
  const photoContext = cache.photoMask.getContext('2d');
  if (!letter || !photoContext) return;

  // The cutout hides the footer mark through the half-dissolved photo and letters.
  context.drawImage(silhouette, photo.x, photo.y, photo.width, photo.height);
  const { x, y } = reveal;
  const right = photo.x + photo.width;
  const bottom = photo.y + photo.height;
  const fullRadius =
    Math.max(
      Math.hypot(x - photo.x, y - photo.y),
      Math.hypot(x - right, y - photo.y),
      Math.hypot(x - photo.x, y - bottom),
      Math.hypot(x - right, y - bottom)
    ) + 60;
  const radius = Math.pow(reveal.amount, 1.5) * fullRadius;

  letter.clearRect(0, 0, cache.letterMask.width, cache.letterMask.height);
  letter.drawImage(cache.letters, 0, 0);
  mask(letter, 'destination-out', (x - bounds.x) * scale, (y - bounds.y) * scale, radius, scale);
  context.drawImage(cache.letterMask, bounds.x, bounds.y, bounds.width, bounds.height);

  const { width, height } = cache.photoMask;
  photoContext.clearRect(0, 0, width, height);
  photoContext.drawImage(silhouette, 0, 0, width, height);
  photoContext.drawImage(image, 0, 0, width, height);
  mask(photoContext, 'destination-in', (x - photo.x) * scale, (y - photo.y) * scale, radius, scale);
  context.drawImage(cache.photoMask, photo.x, photo.y, photo.width, photo.height);
}

export function paintPortrait(
  context: CanvasRenderingContext2D,
  atlas: GlyphAtlas,
  fit: CanvasFit,
  portrait: PortraitLetters,
  ribbons: readonly Ribbon[],
  t: number,
  cache: PortraitCache | null,
  image: HTMLImageElement | null,
  silhouette: HTMLCanvasElement | null,
  reveal: PortraitReveal,
  gathered: GatherCache | null
) {
  if (t <= K.gather[0]) return;
  if (t >= GATHER_COMPLETE && cache) {
    paintLandedPortrait(context, cache, image, silhouette, fit.scale, reveal);
    return;
  }
  let first = 0;
  if (gathered) {
    first = gatherTo(gathered, atlas, portrait, t);
    if (first > 0) {
      context.globalAlpha = 1;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(gathered.canvas, gathered.left, gathered.top);
      context.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
    }
  }
  const sample = { x: 0, y: 0, angle: 0 };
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
    let size = portrait.size[i];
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
      if (turned) context.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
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
  if (turned) context.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
  context.globalAlpha = 1;
}
