import { schema } from '@/data/cinematic/home-schema';

import { SCHEMA_CARD_WIDTH, SCHEMA_HEADER_HEIGHT } from './geometry';

// The headers of all the tables on one sheet, for the ones drawn small or far off: each says its own name and how many
// fields it has, set as on the tables that are read (backend.css).
const GRID = [8, 16] as const;
/** Pixels to one of the schema's units. */
const FINE = 1.2;
const PAD = 12;
const BASELINE = 19;
const GAP = 8;
const FACE = "'Cinematic JetBrains Mono', 'DejaVu Sans Mono', ui-monospace, monospace";

export function printTables(): [HTMLCanvasElement, readonly [number, number], number] {
  const sheet = document.createElement('canvas');
  const [wide, high] = [Math.round(SCHEMA_CARD_WIDTH * FINE), Math.round(SCHEMA_HEADER_HEIGHT * FINE)];
  sheet.width = wide * GRID[0];
  sheet.height = high * GRID[1];
  const context = sheet.getContext('2d');
  schema.nodes.forEach(([name, , , , , fields], i) => {
    if (!context) return;
    context.setTransform(FINE, 0, 0, FINE, (i % GRID[0]) * wide, Math.floor(i / GRID[0]) * high);
    context.font = `400 11px ${FACE}`;
    context.textAlign = 'right';
    context.globalAlpha = 0.6;
    context.fillText(String(fields), SCHEMA_CARD_WIDTH - PAD, BASELINE);
    const room = SCHEMA_CARD_WIDTH - 2 * PAD - GAP - context.measureText(String(fields)).width;
    context.font = `600 13px ${FACE}`;
    context.textAlign = 'left';
    context.globalAlpha = 1;
    let words: string = name;
    while (context.measureText(words).width > room) words = `${words.replace('…', '').slice(0, -1)}…`;
    context.fillText(words, PAD, BASELINE);
  });
  return [sheet, GRID, FINE];
}
