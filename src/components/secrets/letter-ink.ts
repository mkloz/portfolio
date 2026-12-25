/** Where a word's ink is, in the layout pixels of the element that shows it. */
export interface Ink {
  readonly width: number;
  readonly height: number;
  /** For each pixel across, how far down the ink starts; Infinity where there is none. */
  readonly top: Float32Array;
  readonly left: number;
  readonly right: number;
  readonly upper: number;
  readonly lower: number;
}

const DARK = 128;

/**
 * Draws the word as the page does and reads where its ink is, as the page only knows the boxes round letters. The
 * result holds while the element keeps its size; multiply by its box on screen for where the ink is now.
 */
export function traceInk(element: HTMLElement, text: string): Ink | null {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!width || !height || !context) return null;
  const look = getComputedStyle(element);
  context.canvas.width = width;
  context.canvas.height = height;
  context.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
  context.fontKerning = 'none';
  const word = look.textTransform === 'uppercase' ? text.toUpperCase() : text;
  const measured = context.measureText(word);
  // As the browser sets a line: the font's own height in the middle of the line's.
  const line = parseFloat(look.lineHeight) || height;
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = measured;
  const baseline = parseFloat(look.paddingTop) + (line - ascent - descent) / 2 + ascent;
  context.fillText(word, (width - measured.width) / 2, baseline);

  const { data } = context.getImageData(0, 0, width, height);
  const inked = (x: number, y: number) => data[(y * width + x) * 4 + 3] >= DARK;
  const top = new Float32Array(width).fill(Infinity);
  let left = width;
  let right = 0;
  let upper = height;
  let lower = 0;
  for (let x = 0; x < width; x++) {
    let first = 0;
    while (first < height && !inked(x, first)) first++;
    if (first === height) continue;
    top[x] = first;
    left = Math.min(left, x);
    right = x + 1;
    upper = Math.min(upper, first);
    // From the foot up, no farther than the lowest so far.
    let last = height;
    while (last > lower && !inked(x, last - 1)) last--;
    lower = last;
  }
  return right > left ? { width, height, top, left, right, upper, lower } : null;
}
