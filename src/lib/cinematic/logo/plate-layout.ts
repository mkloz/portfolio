import { cinematicFontFamilies } from '@/assets/cinematic/fonts';

import { clamp } from '../easing';
import type { Polygon } from '../geometry/types';

export const LOGO_PLATES = [
  {
    polygon: [
      { x: 52, y: 68 },
      { x: 40, y: -10 },
      { x: 130, y: -10 },
      { x: 130, y: 50 }
    ],
    opacity: 1,
    depth: 1.2
  },
  {
    polygon: [
      { x: 52, y: 68 },
      { x: 130, y: 50 },
      { x: 130, y: 130 },
      { x: 70, y: 130 }
    ],
    opacity: 0.66,
    depth: -0.8
  },
  {
    polygon: [
      { x: 52, y: 68 },
      { x: 70, y: 130 },
      { x: -10, y: 130 },
      { x: -10, y: 80 }
    ],
    opacity: 0.83,
    depth: 0.4
  },
  {
    polygon: [
      { x: 52, y: 68 },
      { x: -10, y: 80 },
      { x: -10, y: -10 },
      { x: 40, y: -10 }
    ],
    opacity: 0.5,
    depth: -1.4
  }
] as const;

// Plate positions use local units and are projected to the stage at this scale.
export const LOGO_SCALE = 5.3;
export const LOGO_FONT_SIZE = 1.78;
export const LOGO_ROW_HEIGHT = 2.3;
export const LOGO_PLATE_MIN = 16;
export const LOGO_PLATE_MAX = 104;
export const LOGO_PLATE_SIZE = LOGO_PLATE_MAX - LOGO_PLATE_MIN;
export const LOGO_NODE = { x: 52, y: 68 } as const;
/** A word like the others, set where the plates meet. */
export const LOGO_YOU = 'you';

const FONT_FAMILY = `"${cinematicFontFamilies.text}"`;
export const LOGO_WORD_FONT = `500 ${LOGO_FONT_SIZE * LOGO_SCALE}px ${FONT_FAMILY}`;

// Text stays inside the rounded square and clear of the seams.
const PLATE_CORNER_RADIUS = 8;
const SEAM_CLEARANCE = 1.4;
const SAMPLE_STEP = 0.08;
const MIN_WORD_GAP = 0.5;
// Keep the reference's initial word and bounded search order when filling each span.
const FIRST_WORD = 37;
const MAX_WORD_CANDIDATES = 90;

interface PlateTextPosition {
  readonly plate: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
}

export interface LogoWord extends PlateTextPosition {
  readonly text: string;
}

export interface LogoGlyph extends PlateTextPosition {
  readonly glyph: string;
}

export interface LogoLayout {
  readonly rows: readonly number[];
  readonly words: readonly LogoWord[];
  readonly glyphs: readonly LogoGlyph[];
}

/** Return the text advance in pixels for the supplied canvas font descriptor. */
export type MeasureLogoText = (font: string, text: string) => number;

interface MeasuredWord {
  readonly text: string;
  readonly width: number;
}

export function logoRasterFont(rasterScale: number): string {
  return `500 ${(LOGO_FONT_SIZE * rasterScale).toFixed(2)}px ${FONT_FAMILY}`;
}

export function logoPlateAlpha(plate: (typeof LOGO_PLATES)[number]): number {
  return 0.12 + 0.86 * plate.opacity ** 1.6;
}

function insidePolygon(polygon: Polygon, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const current = polygon[i];
    const previous = polygon[j];
    const straddlesBaseline = current.y > y !== previous.y > y;
    if (straddlesBaseline && x < ((previous.x - current.x) * (y - current.y)) / (previous.y - current.y) + current.x) {
      inside = !inside;
    }
  }
  return inside;
}

function edgeDistance(x: number, y: number, a: Polygon[number], b: Polygon[number]): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const t = clamp(((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy));
  return Math.hypot(x - a.x - vx * t, y - a.y - vy * t);
}

function insidePlate(x: number, y: number): boolean {
  if (x < LOGO_PLATE_MIN || x > LOGO_PLATE_MAX || y < LOGO_PLATE_MIN || y > LOGO_PLATE_MAX) return false;
  const min = LOGO_PLATE_MIN + PLATE_CORNER_RADIUS;
  const max = LOGO_PLATE_MAX - PLATE_CORNER_RADIUS;
  return Math.hypot(x - clamp(x, min, max), y - clamp(y, min, max)) <= PLATE_CORNER_RADIUS;
}

function usableSpans(polygon: Polygon, baseline: number): [number, number][] {
  const centerY = baseline - LOGO_FONT_SIZE * 0.36;
  const top = baseline - LOGO_FONT_SIZE * 0.72;
  const spans: [number, number][] = [];
  let start: number | undefined;

  for (let x = LOGO_PLATE_MIN; x <= LOGO_PLATE_MAX + 0.01; x += SAMPLE_STEP) {
    const fits =
      insidePlate(x, centerY) &&
      insidePlate(x, top) &&
      insidePlate(x, baseline) &&
      insidePolygon(polygon, x, centerY) &&
      polygon.every((point, i) => edgeDistance(x, centerY, point, polygon[(i + 1) % polygon.length]) > SEAM_CLEARANCE);
    if (fits) {
      start ??= x;
    } else if (start !== undefined) {
      spans.push([start, x]);
      start = undefined;
    }
  }

  if (start !== undefined) spans.push([start, LOGO_PLATE_MAX]);
  return spans;
}

/** The span nearest where the plates meet that has room for a word of this width. */
function nearestSpan(rows: readonly number[], width: number) {
  let nearest: { plate: number; row: number; start: number } | null = null;
  let best = Infinity;
  LOGO_PLATES.forEach(({ polygon }, plate) => {
    rows.forEach((y, row) => {
      for (const [start, end] of usableSpans(polygon, y)) {
        if (end - start < width) continue;
        const x = clamp(LOGO_NODE.x, start + width / 2, end - width / 2);
        const distance = Math.hypot(x - LOGO_NODE.x, y - LOGO_NODE.y);
        if (distance < best) {
          best = distance;
          nearest = { plate, row, start };
        }
      }
    });
  });
  return nearest as { plate: number; row: number; start: number } | null;
}

function addWords(vocabulary: MeasuredWord[], rows: readonly number[], words: LogoWord[], you?: MeasuredWord): void {
  const minWordWidth = vocabulary.reduce((min, word) => Math.min(min, word.width), Infinity);
  if (minWordWidth > LOGO_PLATE_SIZE) return;
  let cursor = FIRST_WORD;
  const home = you ? nearestSpan(rows, you.width) : null;

  function takeWord(room: number): MeasuredWord | undefined {
    for (let offset = 0; offset < MAX_WORD_CANDIDATES; offset++) {
      const index = (cursor + offset) % vocabulary.length;
      const word = vocabulary[index];
      if (word.width > room) continue;
      if (offset) {
        vocabulary.splice(index, 1);
        vocabulary.splice(cursor % vocabulary.length, 0, word);
      }
      cursor++;
      return word;
    }
  }

  LOGO_PLATES.forEach(({ polygon }, plate) => {
    rows.forEach((y, row) => {
      for (const [start, end] of usableSpans(polygon, y)) {
        const length = end - start;
        // "you" opens the span nearest where the plates meet, in the same type as the rest.
        const fitted: MeasuredWord[] =
          you && home && home.plate === plate && home.row === row && home.start === start ? [you] : [];
        let used = fitted.length ? fitted[0].width : 0;

        while (length - used - (fitted.length ? MIN_WORD_GAP : 0) >= minWordWidth) {
          const gap = fitted.length ? MIN_WORD_GAP : 0;
          const word = takeWord(length - used - gap);
          if (!word) break;
          used += word.width + gap;
          fitted.push(word);
        }

        const totalWidth = fitted.reduce((sum, word) => sum + word.width, 0);
        const gap = fitted.length > 1 ? Math.min((length - totalWidth) / (fitted.length - 1), MIN_WORD_GAP * 4) : 0;
        let x = fitted.length > 1 ? start : start + (length - totalWidth) / 2;
        for (const word of fitted) {
          words.push({ plate, row, x, y, text: word.text });
          x += word.width + gap;
        }
      }
    });
  });
}

/** Rebuild after the intended font is ready. The same layout can be rasterized at different densities. */
export function prepareLogoLayout(interestWords: readonly string[], measureText: MeasureLogoText): LogoLayout {
  const measured = new Map<string, number>();
  function measure(text: string): number {
    const previous = measured.get(text);
    if (previous !== undefined) return previous;
    const width = measureText(LOGO_WORD_FONT, text) / LOGO_SCALE;
    measured.set(text, width);
    return width;
  }

  const vocabulary = interestWords
    .map((text) => text.toLowerCase())
    .filter((text) => text.length > 1)
    .map((text) => ({ text, width: measure(text) }))
    .filter(({ width }) => Number.isFinite(width) && width > 0);

  const rows: number[] = [];
  for (let y = LOGO_PLATE_MIN + LOGO_ROW_HEIGHT * 0.95; y < LOGO_PLATE_MAX; y += LOGO_ROW_HEIGHT) rows.push(y);

  const words: LogoWord[] = [];
  const you = { text: LOGO_YOU, width: measure(LOGO_YOU) };
  addWords(vocabulary, rows, words, Number.isFinite(you.width) && you.width > 0 ? you : undefined);

  const glyphs: LogoGlyph[] = [];
  for (const word of words) {
    let x = word.x;
    for (const glyph of word.text) {
      if (glyph !== ' ') glyphs.push({ plate: word.plate, row: word.row, x, y: word.y, glyph });
      x += measure(glyph);
    }
  }
  glyphs.sort((a, b) => a.row - b.row || a.x - b.x);

  return { rows, words, glyphs };
}
