import { lerp } from '@/lib/cinematic/easing';

/**
 * The strips' pictures as they pass: printed in dots of their own colours on black, larger where the picture is
 * lighter, as in a newspaper. The pointer's glass shows the picture itself (bridge.tsx).
 */

/** One dot to this many of the page's pixels. */
const PITCH = 4;
/** The biggest dots nearly touch, so a white screenshot is a fine grid and not a white slab. */
const FULL = 0.47;
/** How light the ink is: quieter than the paragraph between the strips; and how much of the colour is in it. */
const INK = 206;
const COLOUR = 0.85;
/** Below this lightness there is no dot. */
const DARK = 0.045;

const luminance = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Print a loaded picture onto the canvas, as large as the canvas is shown, in pieces. */
export function* printDots(
  canvas: HTMLCanvasElement,
  picture: HTMLImageElement,
  width: number,
  height: number
): Generator<undefined, void> {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const columns = Math.round(width / PITCH);
  const rows = Math.round(height / PITCH);
  const small = document.createElement('canvas');
  small.width = columns;
  small.height = rows;
  const reader = small.getContext('2d', { willReadFrequently: true });
  const context = canvas.getContext('2d');
  if (!reader || !context) return;
  reader.imageSmoothingQuality = 'high';
  reader.drawImage(picture, 0, 0, columns, rows);
  const { data } = reader.getImageData(0, 0, columns, rows);
  yield;
  // Set pixel by pixel: as so many round shapes it would take the browser far longer, and only once they are shown.
  const print = context.createImageData(Math.round(width * ratio), Math.round(height * ratio));
  const across = print.width / columns;
  const down = print.height / rows;
  const dots = print.data;
  for (let row = 0; row < rows; row++) {
    if (row === rows >> 1) yield;
    for (let column = 0; column < columns; column++) {
      const at = (row * columns + column) * 4;
      const [r, g, b] = [data[at], data[at + 1], data[at + 2]];
      const light = luminance(r, g, b);
      if (light < DARK) continue;
      const radius = across * FULL * Math.sqrt(light);
      const x = (column + 0.5) * across - 0.5;
      const y = (row + 0.5) * down - 0.5;
      // It takes the picture's colour there. How light it is, its size says already.
      const lightest = Math.max(r, g, b, 1);
      const [red, green, blue] = [r, g, b].map((part) => lerp(INK, (part * INK) / lightest, COLOUR));
      const [left, right] = [Math.max(0, Math.ceil(x - radius - 0.5)), Math.min(print.width - 1, x + radius + 0.5)];
      const last = Math.min(print.height - 1, y + radius + 0.5);
      for (let j = Math.max(0, Math.ceil(y - radius - 0.5)); j <= last; j++) {
        for (let i = left; i <= right; i++) {
          const cover = 255 * Math.min(1, radius + 0.5 - Math.sqrt((i - x) ** 2 + (j - y) ** 2));
          const to = (j * print.width + i) * 4;
          if (cover <= dots[to + 3]) continue;
          dots[to] = red;
          dots[to + 1] = green;
          dots[to + 2] = blue;
          dots[to + 3] = cover;
        }
      }
    }
  }
  // A canvas is empty once it changes its size, so what it shows until now stays there to the end.
  canvas.width = print.width;
  canvas.height = print.height;
  context.putImageData(print, 0, 0);
}
