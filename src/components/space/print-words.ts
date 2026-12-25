/** How many times the words go round the ring. */
const TIMES = 3;
const WIDTH = 4096;
const HEIGHT = 168;

/** A band of words for the ring round the drum of projects; it closes on itself. */
export function printWords(words: string): HTMLCanvasElement {
  const band = document.createElement('canvas');
  band.width = WIDTH;
  band.height = HEIGHT;
  const context = band.getContext('2d');
  if (!context) return band;
  context.font = `${HEIGHT * 0.8}px 'Cinematic Anton', Impact, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const line = words.toUpperCase();
  const own = context.measureText(line).width;
  const room = (WIDTH / TIMES) * 0.8;
  for (let i = 0; i < TIMES; i++) {
    context.setTransform(Math.min(1.15, room / own), 0, 0, 1, ((i + 0.5) * WIDTH) / TIMES, HEIGHT * 0.54);
    context.fillText(line, 0, 0);
  }
  return band;
}
