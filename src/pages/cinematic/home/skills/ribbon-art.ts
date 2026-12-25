import { clamp, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';

import { ATLAS_FONT_SIZE, GLYPH_SPACING, type GlyphAtlas, RIBBON_FONT_SIZE } from './glyph-atlas';
import type { Ink, InkEnd } from './ink-gl';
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
/** The face of a ribbon and its tags: dark, and the pointed or open one's; and its letters, on the dark and on the light.
 * All of 1, which is white. */
const DARK = [34 / 255, 236 / 255] as const;
const LIGHT = [240 / 255, 18 / 255] as const;
const LETTERS = [1, 11 / 255] as const;
/** The dark each ribbon keeps clear round itself, so that it stands off what is under it. */
export const CLEAR = 5;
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
/** The two ends of the piece that is being drawn. */
const ends: [InkEnd, InkEnd] = [
  { x: 0, y: 0, angle: 0, half: 0, within: 0 },
  { x: 0, y: 0, angle: 0, half: 0, within: 0 }
];

export function paintRibbons(
  ink: Ink,
  atlas: GlyphAtlas,
  fit: CanvasFit,
  width: number,
  ribbons: readonly Ribbon[],
  menu: RibbonMenu,
  t: number
) {
  const whole = 1 - segmentProgress(t, K.brk[0], K.brk[1]);
  if (whole <= 0) return;
  // Only what the window shows is drawn.
  const left = -fit.x / fit.scale - 60;
  const right = (width - fit.x) / fit.scale + 60;

  /** Draws along the ribbon, by two steps at a time: the ribbon itself, or a tag of half this height. */
  const run = (
    kind: 'ribbon' | 'tag',
    ribbon: Ribbon,
    from: number,
    to: number,
    [first, last]: readonly [number, number],
    tone: number,
    shown: number,
    half = 0
  ) => {
    let [a, b] = ends;
    /** A place along it; past the first or the last step of a tag there is the round end of it. */
    const lay = (end: InkEnd, at: number) => {
      const place = clamp(at, first, last);
      const on = (at - place) * STEP;
      samplePath(ribbon, place, sample);
      end.x = sample.x + Math.cos(sample.angle) * on;
      end.y = sample.y + Math.sin(sample.angle) * on;
      end.angle = sample.angle;
      end.half = half || ribbon.half[Math.round(place)];
      end.within = Math.min(at - first, last - at) * STEP;
    };
    lay(a, from);
    for (let at = from; at < to;) {
      at = Math.min(to, at < first ? first : at < last ? Math.min(last, at + 2) : to);
      lay(b, at);
      if (Math.max(a.x, b.x) > left && Math.min(a.x, b.x) < right) ink.piece(kind, a, b, tone, shown);
      [a, b] = [b, a];
    }
  };
  const drawPiece = (ribbon: Ribbon, { start, end, dark, textAlpha }: RibbonSurface, from: number, to: number) => {
    run('ribbon', ribbon, from, to, [start, end], lerp(DARK[0], LIGHT[0], ribbon.light), 1);
    if (textAlpha <= 0.01) return;

    const half = (RIBBON_WIDTH - TAG_EDGE) / 2;
    const cap = half / STEP;
    for (const word of ribbon.words) {
      if (!word.isTag || word.to < from || word.from >= to) continue;
      const near = Math.max(start + cap + 1, word.from - TAG_ROOM / STEP);
      const far = Math.min(end - cap - 1, word.to + TAG_ROOM / STEP);
      if (far - near < 1) continue;
      const room = cap + 1 / STEP;
      run('tag', ribbon, near - room, far + room, [near, far], (dark ? DARK : LIGHT)[1], textAlpha, half);
    }
    for (const { at, char, isTag } of ribbon.glyphs) {
      if (at < from || at >= to) continue;
      const glyph = atlas.glyphs.get(char);
      if (!glyph) continue;
      samplePath(ribbon, at, sample);
      if (sample.x < left || sample.x > right) continue;
      const tone = LETTERS[isTag === dark ? 1 : 0];
      ink.letter(sample.x, sample.y, sample.angle, TYPE_SCALE, glyph.x, glyph.width, tone, textAlpha);
    }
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
  if (whole < 1) ink.fade(whole);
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
