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

/** Print a loaded picture onto the canvas, as large as the canvas is shown. */
export function printDots(canvas: HTMLCanvasElement, picture: HTMLImageElement, width: number, height: number) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const columns = Math.round(width / PITCH);
  const rows = Math.round(height / PITCH);
  const small = document.createElement('canvas');
  small.width = columns;
  small.height = rows;
  const reader = small.getContext('2d', { willReadFrequently: true });
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  if (!reader || !context) return;
  reader.imageSmoothingQuality = 'high';
  reader.drawImage(picture, 0, 0, columns, rows);
  const inks = reader.getImageData(0, 0, columns, rows);
  const { data } = inks;
  const across = canvas.width / columns;
  const down = canvas.height / rows;
  context.beginPath();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const at = (row * columns + column) * 4;
      const light = luminance(data[at], data[at + 1], data[at + 2]);
      if (light < DARK) continue;
      const radius = across * FULL * Math.sqrt(light);
      const x = (column + 0.5) * across;
      const y = (row + 0.5) * down;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 7);
    }
  }
  context.fill();

  // Each dot takes the picture's colour there. How light it is, its size says already.
  for (let i = 0; i < data.length; i += 4) {
    const lightest = Math.max(data[i], data[i + 1], data[i + 2], 1);
    for (let k = 0; k < 3; k++) data[i + k] = lerp(INK, (data[i + k] * INK) / lightest, COLOUR);
  }
  reader.putImageData(inks, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.imageSmoothingEnabled = false;
  context.drawImage(small, 0, 0, canvas.width, canvas.height);
}
