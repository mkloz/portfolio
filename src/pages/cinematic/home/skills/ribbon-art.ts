import { clamp, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';

import { ATLAS_FONT_SIZE, ATLAS_HEIGHT, GLYPH_SPACING, type GlyphAtlas, RIBBON_FONT_SIZE } from './glyph-atlas';
import { type RibbonMenu, sheetShown, sheetTaut } from './ribbon-menu';
import {
  type Crossing,
  crossings,
  pathSample,
  type Ribbon,
  RIBBON_WIDTH,
  ribbonEntrance,
  type RibbonSurface,
  samplePath,
  STEP
} from './ribbon-paths';

export interface CanvasFit {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const TYPE_SCALE = RIBBON_FONT_SIZE / ATLAS_FONT_SIZE;
/** The face of a ribbon and its print: dark, and the pointed or open one's. */
const DARK = [34, 236] as const;
const LIGHT = [240, 18] as const;
/** The dark each ribbon keeps clear round itself, so that it stands off what is under it. */
const CLEAR = 5;
/** A group's name stands on a tag, this much narrower than the ribbon and this much longer than the name. */
const TAG_EDGE = 15;
const TAG_ROOM = 9;
/** How far its words run with the scroll, in stage units for one of scene time. */
const WORDS_RUN = 280;

/** What of the ribbon shows, and the letters and words that are on it now. */
function layOut(ribbon: Ribbon, atlas: GlyphAtlas, index: number, t: number, taut: number) {
  const { length, light, glyphs, words, text, period } = ribbon;
  glyphs.length = 0;
  words.length = 0;
  const visible = lerp(ribbonEntrance(t, index), 1, taut) * length;
  if (visible < 1) {
    ribbon.surface = null;
    return;
  }
  const start = ribbon.fromRight ? length - visible : 0;
  const end = ribbon.fromRight ? length : visible;
  const textAlpha =
    Math.abs(light - 0.5) *
    2 *
    (1 - segmentProgress(t, K.brk[0] + 0.03, K.brk[1] + 0.02)) *
    (1 - segmentProgress(taut, 0.05, 0.7));
  ribbon.surface = { start, end, dark: light < 0.5, textAlpha };
  if (textAlpha <= 0.01 || period <= 1) return;

  const offset = (t - K.thIn[0]) * WORDS_RUN * ribbon.direction + ribbon.textOffset;
  let along = -(((offset % period) + period) % period);
  let from = -1;
  let last = { end: 0, isTag: false };
  for (let i = 0; along < length * STEP; i++) {
    const { char, isTag, inWord } = text[i % text.length];
    const advance = (atlas.glyphs.get(char)?.advance ?? 0) * TYPE_SCALE + GLYPH_SPACING;
    if (along + advance > 0) {
      const middle = (along + advance / 2) / STEP;
      const half = advance / 2 / STEP;
      const shown = middle - half > start && middle + half < end;
      if (from >= 0 && (!inWord || !shown)) {
        words.push({ from, to: last.end, isTag: last.isTag });
        from = -1;
      }
      if (shown) {
        if (inWord && from < 0) from = middle - half;
        last = { end: middle + half, isTag };
        if (char !== ' ') glyphs.push({ at: middle, char, isTag, half });
      }
    }
    along += advance;
  }
  if (from >= 0) words.push({ from, to: last.end, isTag: last.isTag });
}

const sample = pathSample();
/** The ribbon's outline between two places, with room round it. */
function outline(context: CanvasRenderingContext2D, ribbon: Ribbon, start: number, end: number, room = 0) {
  const right: number[] = [];
  let first = true;
  const add = (at: number) => {
    samplePath(ribbon, at, sample);
    const width = ribbon.half[Math.round(clamp(at, 0, ribbon.length))] + room;
    const across = -Math.sin(sample.angle) * width;
    const down = Math.cos(sample.angle) * width;
    if (first) context.moveTo(sample.x + across, sample.y + down);
    else context.lineTo(sample.x + across, sample.y + down);
    first = false;
    right.push(sample.x - across, sample.y - down);
  };
  context.beginPath();
  add(start);
  for (let i = Math.floor(start) + 1; i < end; i += 2) add(i);
  add(end);
  for (let j = right.length - 2; j >= 0; j -= 2) context.lineTo(right[j], right[j + 1]);
  context.closePath();
}

const grey = (tone: number) => `rgb(${tone},${tone},${tone})`;

export function paintRibbons(
  context: CanvasRenderingContext2D,
  atlas: GlyphAtlas,
  fit: CanvasFit,
  ribbons: readonly Ribbon[],
  menu: RibbonMenu,
  t: number
) {
  const whole = 1 - segmentProgress(t, K.brk[0], K.brk[1]);
  if (whole <= 0) return;
  // Only what the window shows is drawn.
  const left = -fit.x / fit.scale - 60;
  const right = (context.canvas.width - fit.x) / fit.scale + 60;

  const drawPiece = (ribbon: Ribbon, { start, end, dark, textAlpha }: RibbonSurface, from: number, to: number) => {
    context.globalAlpha = 1;
    context.fillStyle = '#000';
    outline(context, ribbon, from, to, CLEAR);
    context.fill();
    // Drawn over itself it covers its own seam.
    outline(context, ribbon, Math.max(start, from - 0.3), Math.min(end, to + 0.3));
    context.fillStyle = grey(Math.round(lerp(DARK[0], LIGHT[0], ribbon.light)));
    context.fill();
    if (textAlpha <= 0.01) return;

    context.globalAlpha = textAlpha;
    context.lineCap = 'round';
    context.lineWidth = RIBBON_WIDTH - TAG_EDGE;
    context.strokeStyle = grey((dark ? DARK : LIGHT)[1]);
    for (const word of ribbon.words) {
      if (!word.isTag || word.to < from || word.from >= to) continue;
      const cap = context.lineWidth / 2 / STEP;
      const near = Math.max(start + cap + 1, word.from - TAG_ROOM / STEP);
      const far = Math.min(end - cap - 1, word.to + TAG_ROOM / STEP);
      if (far - near < 1) continue;
      context.beginPath();
      for (let at = near; at < far + 2; at += 2) {
        samplePath(ribbon, Math.min(at, far), sample);
        context.lineTo(sample.x, sample.y);
      }
      context.stroke();
    }
    for (const { at, char, isTag } of ribbon.glyphs) {
      if (at < from || at >= to) continue;
      const glyph = atlas.glyphs.get(char);
      if (!glyph) continue;
      samplePath(ribbon, at, sample);
      if (sample.x < left || sample.x > right) continue;
      const cos = Math.cos(sample.angle) * TYPE_SCALE * fit.scale;
      const sin = Math.sin(sample.angle) * TYPE_SCALE * fit.scale;
      context.setTransform(cos, sin, -sin, cos, sample.x * fit.scale + fit.x, sample.y * fit.scale + fit.y);
      context.drawImage(
        isTag === dark ? atlas.black : atlas.white,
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

  ribbons.forEach((ribbon, index) => layOut(ribbon, atlas, index, t, sheetTaut(menu.sheets[index])));
  const inFront = (index: number) =>
    sheetShown(menu.sheets[index]) ? 1 + menu.sheets[index].open.value : index === menu.hover ? 1 : 0;
  // From the lowest in the weave to the highest, then the pointed one, then the open list.
  const layers = ribbons
    .flatMap((ribbon, index) => (ribbon.surface ? [{ ribbon, surface: ribbon.surface, front: inFront(index) }] : []))
    .sort((a, b) => a.front - b.front || a.ribbon.level - b.ribbon.level);
  const woven = layers.filter(({ front }) => !front);
  for (const { ribbon, surface } of woven) drawPiece(ribbon, surface, surface.start, surface.end);
  // Each lies over the others in some places and under them in others: where the one drawn first is over, it is drawn
  // there again.
  woven.forEach((a, i) => {
    for (const b of woven.slice(i + 1)) {
      for (const crossing of crossings(a.ribbon, b.ribbon)) {
        if (!crossing.aInFront) continue;
        const [from, to] = spanOver(a.ribbon, a.surface, b.ribbon, b.surface, crossing);
        if (to - from > 1) drawPiece(a.ribbon, a.surface, from, to);
      }
    }
  });
  for (const { ribbon, surface, front } of layers) if (front) drawPiece(ribbon, surface, surface.start, surface.end);
  context.globalAlpha = 1;
  if (whole < 1) {
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = `rgba(0,0,0,${whole.toFixed(3)})`;
    context.fillRect(left, -200, right - left, 1300);
    context.globalCompositeOperation = 'source-over';
  }
}

/** Enough of the ribbon in front to cover the crossing, without cutting through a letter or a tag. */
function spanOver(over: Ribbon, surface: RibbonSurface, under: Ribbon, below: RibbonSurface, { a, b }: Crossing) {
  if (b < below.start - 8 || b > below.end + 8) return [0, 0];
  const angle = samplePath(over, a, sample).angle;
  const between = angle - samplePath(under, b, sample).angle;
  const lean = Math.max(0.25, Math.abs(Math.sin(between)));
  const own = over.half[Math.round(a)];
  const other = under.half[Math.round(b)];
  const reach = ((other + CLEAR + 24) / lean + (own * Math.abs(Math.cos(between))) / lean + 8) / STEP;
  let from = a - reach;
  let to = a + reach;
  for (const { at, half } of over.glyphs) {
    if (at - half < from && at + half > from) from = at - half - 0.1;
    if (at - half < to && at + half > to) to = at + half + 0.1;
  }
  for (const word of over.words) {
    if (!word.isTag) continue;
    if (word.from - 6 < from && word.to + 6 > from) from = word.from - 6;
    if (word.from - 6 < to && word.to + 6 > to) to = word.to + 6;
  }
  return [Math.max(surface.start, from), Math.min(surface.end, to)];
}
