import type { Point } from '../types';
import { polygonCentroid } from './power-diagram';
import type { Polygon } from './types';

export interface PolygonTextLine {
  readonly text: string;
  readonly width: number;
  readonly advances: readonly number[];
}

export interface PolygonTextOption {
  readonly lines: readonly PolygonTextLine[];
  readonly maxWidth: number;
}

export interface PolygonTextRoom {
  readonly center: Point;
  readonly width: number;
  readonly height: number;
}

export interface PolygonTextFit {
  readonly optionIndex: number;
  readonly fontSize: number;
}

// Measure once at this size to cache line widths and glyph advances in em units.
export const POLYGON_TEXT_MEASUREMENT_SIZE = 100;
// Limit how many lines a label can wrap onto.
const MAX_LABEL_LINES = 3;
// Try the full-size label before scaling down.
const BASE_FONT_SIZE = 26;
// Preserve the label's minimum rendered size once it has room to appear.
const MIN_FONT_SIZE = 13;
// Reserve this much vertical room per line when comparing wraps.
const LINE_HEIGHT_FACTOR = 1.2;
// Sample above and below the centroid to account for sloping cell walls.
const CHORD_OFFSET = 16;
// Reserve horizontal padding inside the narrowest sampled chord.
const CELL_WIDTH_FRACTION = 0.7;
// Reserve vertical padding along the center chord.
const CELL_HEIGHT_FRACTION = 0.42;
// Keep the label hidden until the cell has this much horizontal room.
const MIN_LABEL_ROOM_WIDTH = 24;
// Keep the label hidden until the cell has at least this much vertical room.
const MIN_LABEL_ROOM_HEIGHT = 10;
// Retain the previous wrap through small font-size changes.
const FONT_SIZE_HYSTERESIS = 2;
// Keep the previous wrap up to this multiple of the available width.
const WIDTH_HYSTERESIS_FACTOR = 1.04;
// The per-second rate of the capped linear font-size interpolation.
const FONT_SIZE_SMOOTHING_RATE = 10;

/** Cache normalized line widths and prefix advances with the caller's 100px font measurement. */
export function measurePolygonText(name: string, measureText: (text: string) => number): PolygonTextOption[] {
  const words = name.split(' ');
  const options: PolygonTextOption[] = [];
  const measure = (text: string) => measureText(text) / POLYGON_TEXT_MEASUREMENT_SIZE;
  for (let count = 1; count <= MAX_LABEL_LINES; count++) {
    const wordsPerLine = Math.ceil(words.length / count);
    const breaks: string[] = [];
    for (let k = 0; k < words.length; k += wordsPerLine) {
      breaks.push(words.slice(k, k + wordsPerLine).join(' '));
    }
    if (breaks.length !== count) continue;
    const lines = breaks.map(
      (text): PolygonTextLine => ({
        text,
        width: measure(text),
        // The reference counts code points here and slices UTF-16 prefixes for measurement.
        advances: [...text].map((_, index) => measure(text.slice(0, index)))
      })
    );
    options.push({ lines, maxWidth: Math.max(...lines.map((line) => line.width)) });
  }
  return options;
}

function chordLength(polygon: Polygon, offset: number, along: 'x' | 'y', across: 'x' | 'y'): number {
  let min = Infinity;
  let max = -Infinity;
  for (let k = 0; k < polygon.length; k++) {
    const p = polygon[k];
    const q = polygon[(k + 1) % polygon.length];
    if ((p[across] - offset) * (q[across] - offset) <= 0 && p[across] !== q[across]) {
      const intersection = p[along] + ((offset - p[across]) / (q[across] - p[across])) * (q[along] - p[along]);
      if (intersection < min) min = intersection;
      if (intersection > max) max = intersection;
    }
  }
  return max > min ? max - min : 0;
}

export function getPolygonTextRoom(polygon: Polygon): PolygonTextRoom | undefined {
  const center = polygonCentroid(polygon);
  if (!center) return;
  const { x, y } = center;
  const width =
    Math.min(
      chordLength(polygon, y, 'x', 'y'),
      chordLength(polygon, y - CHORD_OFFSET, 'x', 'y'),
      chordLength(polygon, y + CHORD_OFFSET, 'x', 'y')
    ) * CELL_WIDTH_FRACTION;
  const height = chordLength(polygon, x, 'y', 'x') * CELL_HEIGHT_FRACTION;
  return { center, width, height };
}

/** Keep prior fit state per feature and reuse it on the next visible draw. */
export function fitPolygonText(
  options: readonly PolygonTextOption[],
  { width, height }: Pick<PolygonTextRoom, 'width' | 'height'>,
  previous: PolygonTextFit | undefined,
  dt: number,
  reducedMotion: boolean
): PolygonTextFit | undefined {
  if (!options.length || width < MIN_LABEL_ROOM_WIDTH || height < MIN_LABEL_ROOM_HEIGHT) return;

  let optionIndex = options.findIndex(
    (option) =>
      option.maxWidth * BASE_FONT_SIZE <= width && option.lines.length * LINE_HEIGHT_FACTOR * BASE_FONT_SIZE <= height
  );
  let targetSize = BASE_FONT_SIZE;
  if (optionIndex < 0) {
    targetSize = 0;
    optionIndex = 0;
    options.forEach((option, index) => {
      const size = Math.min(width / option.maxWidth, height / (option.lines.length * LINE_HEIGHT_FACTOR));
      if (size > targetSize) {
        targetSize = size;
        optionIndex = index;
      }
    });
    targetSize = Math.max(MIN_FONT_SIZE, targetSize);
  }

  const priorOption = previous && options[previous.optionIndex];
  if (
    previous &&
    priorOption &&
    previous.optionIndex !== optionIndex &&
    Math.abs(previous.fontSize - targetSize) < FONT_SIZE_HYSTERESIS &&
    priorOption.maxWidth * targetSize <= width * WIDTH_HYSTERESIS_FACTOR
  ) {
    optionIndex = previous.optionIndex;
  }

  const fontSize = previous?.fontSize
    ? previous.fontSize +
      (targetSize - previous.fontSize) * (reducedMotion ? 1 : Math.min(1, dt * FONT_SIZE_SMOOTHING_RATE))
    : targetSize;
  // The reference reads the rounded value back from a Float32Array before drawing.
  return { optionIndex, fontSize: Math.fround(fontSize) };
}
