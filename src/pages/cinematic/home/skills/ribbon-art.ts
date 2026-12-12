import { lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';

import { ATLAS_FONT_SIZE, ATLAS_HEIGHT, GLYPH_SPACING, type GlyphAtlas, RIBBON_FONT_SIZE } from './glyph-atlas';
import {
  type PathSample,
  type Ribbon,
  ribbonArcAtX,
  ribbonEntrance,
  type RibbonSurface,
  ribbonYAtX,
  samplePath
} from './ribbon-paths';

export interface CanvasFit {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const TYPE_SCALE = RIBBON_FONT_SIZE / ATLAS_FONT_SIZE;

function fillSurface(
  ribbon: Ribbon,
  atlas: GlyphAtlas,
  index: number,
  t: number,
  open: boolean,
  band: { width: number; mix: number; eased: number }
) {
  const { length, light } = ribbon;
  const reach = length + 20;
  const visible = lerp(ribbonEntrance(t, index) * reach, reach, open ? band.eased : 0);
  if (visible < 2) {
    ribbon.surface = null;
    return;
  }

  const start = ribbon.fromRight ? Math.max(0, length - visible) : 0;
  const end = ribbon.fromRight ? length : Math.min(length, visible);
  const width = open ? lerp(ribbon.width, band.width, band.eased) : ribbon.width;
  const grey = Math.round(lerp(40, 238, light));
  const dark = light < 0.5;
  const lettersVisible = 1 - segmentProgress(t, K.brk[0] + 0.03, K.brk[1] + 0.02);
  const textAlpha =
    (dark ? (0.5 - light) * 2 : (light - 0.5) * 2) *
    lettersVisible *
    (open ? 1 - segmentProgress(band.mix, 0.12, 0.5) : 1);
  ribbon.surface = { start, end, width, grey, dark, textAlpha };
  const { glyphs, tags, period, text } = ribbon;
  glyphs.length = 0;
  tags.length = 0;
  if (textAlpha <= 0.01 || period <= 0) return;

  const offset = (t - K.thIn[0]) * 300 * ribbon.direction + ribbon.textOffset;
  let distance = -(((offset % period) + period) % period);
  let tagStart = -1;
  let charIndex = 0;
  while (distance < end) {
    const item = text[charIndex++ % text.length];
    const advance = (atlas.glyphs.get(item.char)?.advance ?? 0) * TYPE_SCALE + GLYPH_SPACING;
    const middle = distance + advance / 2;
    if (item.isTag && tagStart < 0) tagStart = distance;
    if (!item.isTag && tagStart >= 0) {
      tags.push(tagStart, distance);
      tagStart = -1;
    }
    if (middle > start + advance / 2 && middle < end - advance / 2 && item.char !== ' ') {
      glyphs.push({ middle, char: item.char, isTag: item.isTag, advance });
    }
    distance += advance;
  }
  if (tagStart >= 0) tags.push(tagStart, distance);
}

function ribbonPolygon(
  context: CanvasRenderingContext2D,
  ribbon: Ribbon,
  start: number,
  end: number,
  halfWidth: number,
  sample: PathSample
) {
  const left: number[] = [];
  const right: number[] = [];
  const add = (x: number, y: number, angle: number) => {
    const nx = -Math.sin(angle) * halfWidth;
    const ny = Math.cos(angle) * halfWidth;
    left.push(x + nx, y + ny);
    right.push(x - nx, y - ny);
  };
  samplePath(ribbon, start, sample);
  add(sample.x, sample.y, sample.angle);
  let i = 0;
  while (i < ribbon.x.length && ribbon.arc[i] <= start) i++;
  for (; i < ribbon.x.length && ribbon.arc[i] < end; i++) {
    const lo = Math.max(0, i - 1);
    const hi = Math.min(ribbon.x.length - 1, i + 1);
    add(ribbon.x[i], ribbon.y[i], Math.atan2(ribbon.y[hi] - ribbon.y[lo], ribbon.x[hi] - ribbon.x[lo]));
  }
  samplePath(ribbon, end, sample);
  add(sample.x, sample.y, sample.angle);
  context.beginPath();
  context.moveTo(left[0], left[1]);
  for (let j = 2; j < left.length; j += 2) context.lineTo(left[j], left[j + 1]);
  for (let j = right.length - 2; j >= 0; j -= 2) context.lineTo(right[j], right[j + 1]);
  context.closePath();
}

function tagPath(context: CanvasRenderingContext2D, ribbon: Ribbon, start: number, end: number, sample: PathSample) {
  samplePath(ribbon, start, sample);
  context.beginPath();
  context.moveTo(sample.x, sample.y);
  let i = 0;
  while (i < ribbon.x.length && ribbon.arc[i] <= start) i++;
  for (; i < ribbon.x.length && ribbon.arc[i] < end; i++) context.lineTo(ribbon.x[i], ribbon.y[i]);
  samplePath(ribbon, end, sample);
  context.lineTo(sample.x, sample.y);
}

function crossingPoints(a: Ribbon, b: Ribbon, aSurface: RibbonSurface, bSurface: RibbonSurface) {
  const crossings: number[] = [];
  let previousDelta: number | null = null;
  let previousX = 0;
  for (let x = -120; x <= 1560; x += 8) {
    const delta = ribbonYAtX(a, x) - ribbonYAtX(b, x);
    if (previousDelta !== null && delta > 0 !== previousDelta > 0) {
      const crossing = previousX + ((x - previousX) * previousDelta) / (previousDelta - delta);
      const aAt = ribbonArcAtX(a, crossing);
      const bAt = ribbonArcAtX(b, crossing);
      if (
        aAt > aSurface.start + 40 &&
        aAt < aSurface.end - 40 &&
        bAt > bSurface.start + 40 &&
        bAt < bSurface.end - 40
      ) {
        crossings.push(crossing);
      }
    }
    previousDelta = delta;
    previousX = x;
  }
  return crossings;
}

// Draw enough of the upper ribbon again to cover the crossing without slicing type or group labels.
function crossoverSpan(
  ribbon: Ribbon,
  under: Ribbon,
  surface: RibbonSurface,
  underSurface: RibbonSurface,
  x: number,
  sample: PathSample
) {
  const center = ribbonArcAtX(ribbon, x);
  const angle = samplePath(ribbon, center, sample).angle;
  const delta = angle - samplePath(under, ribbonArcAtX(under, x), sample).angle;
  const denominator = Math.max(0.25, Math.abs(Math.sin(delta)));
  const halfWidth =
    (underSurface.width / 2 + 12) / denominator + ((ribbon.width / 2) * Math.abs(Math.cos(delta))) / denominator + 8;
  let start = center - halfWidth;
  let end = center + halfWidth;
  for (const { middle, advance } of ribbon.glyphs) {
    const extent = advance / 2 + 1;
    if (middle - extent < start && middle + extent > start) start = middle - extent;
    if (middle - extent < end && middle + extent > end) end = middle + extent;
  }
  for (let i = 0; i < ribbon.tags.length; i += 2) {
    const from = ribbon.tags[i] - 16;
    const to = ribbon.tags[i + 1] + 16;
    if (from < start && to > start) start = from;
    if (from < end && to > end) end = to;
  }
  return { start: Math.max(surface.start, start), end: Math.min(surface.end, end) };
}

export function paintRibbons(
  context: CanvasRenderingContext2D,
  atlas: GlyphAtlas,
  fit: CanvasFit,
  ribbons: readonly Ribbon[],
  order: readonly number[],
  t: number,
  hovered: number,
  opened: number,
  band: { width: number; mix: number; eased: number }
) {
  const breakAlpha = 1 - segmentProgress(t, K.brk[0], K.brk[1]);
  if (breakAlpha <= 0) return;
  const sample = { x: 0, y: 0, angle: 0 };
  const drawPiece = (ribbon: Ribbon, surface: RibbonSurface, start: number, end: number) => {
    ribbonPolygon(context, ribbon, start, end, surface.width / 2 + 6, sample);
    context.fillStyle = '#000';
    context.globalAlpha = breakAlpha;
    context.fill();
    ribbonPolygon(
      context,
      ribbon,
      Math.max(surface.start, start - 2),
      Math.min(surface.end, end + 2),
      surface.width / 2,
      sample
    );
    context.fillStyle = `rgb(${surface.grey},${surface.grey},${surface.grey})`;
    context.fill();
    if (surface.textAlpha <= 0.01) return;

    context.globalAlpha = surface.textAlpha * breakAlpha;
    context.lineCap = 'round';
    context.lineWidth = ribbon.width - 13;
    const tone = surface.dark ? 236 : 20;
    context.strokeStyle = `rgb(${tone},${tone},${tone})`;
    for (let i = 0; i < ribbon.tags.length; i += 2) {
      if (ribbon.tags[i + 1] < start || ribbon.tags[i] >= end) continue;
      const from = Math.max(surface.start + ribbon.width / 2, ribbon.tags[i] - 8);
      const to = Math.min(surface.end - ribbon.width / 2, ribbon.tags[i + 1] + 8);
      if (to - from < 4) continue;
      tagPath(context, ribbon, from, to, sample);
      context.stroke();
    }
    context.lineCap = 'butt';
    for (const { middle, char, isTag } of ribbon.glyphs) {
      if (middle < start || middle >= end) continue;
      const glyph = atlas.glyphs.get(char);
      if (!glyph) continue;
      const texture = (isTag ? !surface.dark : surface.dark) ? atlas.white : atlas.black;
      samplePath(ribbon, middle, sample);
      const cosine = Math.cos(sample.angle) * TYPE_SCALE * fit.scale;
      const sine = Math.sin(sample.angle) * TYPE_SCALE * fit.scale;
      context.setTransform(cosine, sine, -sine, cosine, sample.x * fit.scale + fit.x, sample.y * fit.scale + fit.y);
      context.drawImage(
        texture,
        glyph.x,
        0,
        glyph.width,
        ATLAS_HEIGHT,
        -glyph.width / 2,
        -ATLAS_HEIGHT / 2,
        glyph.width,
        ATLAS_HEIGHT
      );
    }
    context.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
  };

  for (const index of order) fillSurface(ribbons[index], atlas, index, t, index === opened, band);
  const layers = order.flatMap((index) => {
    const ribbon = ribbons[index];
    return ribbon.surface ? [{ index, ribbon, surface: ribbon.surface }] : [];
  });
  for (const { index, ribbon, surface } of layers) {
    if (index !== hovered) drawPiece(ribbon, surface, surface.start, surface.end);
  }
  for (let i = 0; i < layers.length; i++) {
    const a = layers[i];
    if (a.index === hovered) continue;
    for (let j = i + 1; j < layers.length; j++) {
      const b = layers[j];
      if (b.index === hovered) continue;
      crossingPoints(a.ribbon, b.ribbon, a.surface, b.surface).forEach((x, crossing) => {
        // a was painted first, so only its even crossings need an extra pass.
        if ((a.index + b.index + crossing) % 2 !== 0) return;
        const span = crossoverSpan(a.ribbon, b.ribbon, a.surface, b.surface, x, sample);
        if (span.end - span.start > 8) drawPiece(a.ribbon, a.surface, span.start, span.end);
      });
    }
  }
  const front = layers.find(({ index }) => index === hovered);
  if (front) drawPiece(front.ribbon, front.surface, front.surface.start, front.surface.end);
  context.globalAlpha = 1;
}
