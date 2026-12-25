import { modules, TILE_HEIGHT, TILE_WIDTH } from './backend-geometry';

/** The print for the build's blocks, on one sheet: a name for each module's key, and then a number for its routes. */
export const NAME_CELLS = [6, 10] as const;
export const COUNTS_FROM = 30;
const CELL_WIDTH = 340;
const CELL_HEIGHT = Math.round((CELL_WIDTH * TILE_HEIGHT) / TILE_WIDTH);
const FACE = "'Cinematic DM Sans', system-ui, sans-serif";
/** The room round a name on its key, across and down, in the module's own units. */
export const PAD = [13, 11] as const;
/** The largest and the smallest a name is set, in the same units. */
const SIZES = [23, 14] as const;
const LEADING = 1.08;
const COUNT_SIZE = 24;

/** The words of a name in as few lines as fit across at this size, or null when it needs more room. */
function setName(context: CanvasRenderingContext2D, words: readonly string[], size: number): string[] | null {
  context.font = `700 ${size}px ${FACE}`;
  const [across, down] = [TILE_WIDTH - 2 * PAD[0], TILE_HEIGHT - 2 * PAD[1]];
  const lines: string[] = [];
  for (const word of words) {
    if (context.measureText(word).width > across) return null;
    const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && context.measureText(longer).width <= across) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines.length * size * LEADING <= down ? lines : null;
}

export function printNames(): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = CELL_WIDTH * NAME_CELLS[0];
  sheet.height = CELL_HEIGHT * NAME_CELLS[1];
  const context = sheet.getContext('2d');
  if (!context) return sheet;
  const scale = CELL_WIDTH / TILE_WIDTH;
  const cell = (index: number, draw: () => void) => {
    context.setTransform(
      scale,
      0,
      0,
      scale,
      (index % NAME_CELLS[0]) * CELL_WIDTH,
      Math.floor(index / NAME_CELLS[0]) * CELL_HEIGHT
    );
    draw();
  };
  context.textBaseline = 'top';
  modules.forEach(({ name, routes }, i) => {
    const words = name.split('-');
    let size: number = SIZES[0];
    let lines = setName(context, words, size);
    while (!lines && size > SIZES[1]) lines = setName(context, words, --size);
    cell(i, () => {
      context.font = `700 ${size}px ${FACE}`;
      (lines ?? words).forEach((line, k) => context.fillText(line, PAD[0], PAD[1] + k * size * LEADING));
    });
    cell(COUNTS_FROM + i, () => {
      context.font = `700 ${COUNT_SIZE}px ${FACE}`;
      context.fillText(name === 'realtime' ? 'Socket.IO' : String(routes), PAD[0], PAD[1]);
    });
  });
  return sheet;
}
