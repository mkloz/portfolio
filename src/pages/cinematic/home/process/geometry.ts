import { schema } from '@/data/cinematic/home-schema';
import type { Point } from '@/lib/cinematic/types';

import { REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH } from '../reel/geometry';

export const WINDOW_WIDTH = 1040;
export const WINDOW_HEIGHT = 600;
/** What each side of the window loses when it becomes a picture on the reel. */
export const REEL_CROP = (WINDOW_WIDTH - (REEL_IMAGE_WIDTH * WINDOW_HEIGHT) / REEL_IMAGE_HEIGHT) / 2;
export const WINDOW_LEFT = 200;
export const WINDOW_TOP = 150;
export const WINDOW_CX = WINDOW_WIDTH / 2;
export const WINDOW_CY = WINDOW_HEIGHT / 2;
/** The share of the matching zoom that moves the camera; the panel fades in over the settled card after it. */
export const MATCH_ZOOM_END = 0.86;
/** Where the matching card's name comes to rest on the panel, as its heading. */
export const MATCH_HEADING_X = 34;
export const MATCH_HEADING_Y = 18;
export const SCHEMA_SCALE = 0.25;
/** While they are read the tables stand nearer, and this much lower, with room for their name over them. */
export const READ_SCALE = 1.14;
export const READ_LOWER = 24;
export const SCHEMA_TABLE_TRIM = 20;
export const SCHEMA_CARD_WIDTH = 212;
export const SCHEMA_HEADER_HEIGHT = 28;
const SCHEMA_ROW_HEIGHT = 18;

type SchemaTable = (typeof schema.tables)[number];
export const coreTables = new Map<string, SchemaTable>(schema.tables.map((table) => [table.n, table]));

function nodeCenter(index: number): [number, number] {
  const [name, x, y] = schema.nodes[index];
  const core = coreTables.get(name);
  return core ? [core.x + core.w / 2, core.y + core.h / 2] : [x, y];
}

function schemaCardHeight(rows: number) {
  return SCHEMA_HEADER_HEIGHT + rows * SCHEMA_ROW_HEIGHT + 6;
}

export function nodeRect(index: number): [number, number, number, number] {
  const [name, x, y, rows] = schema.nodes[index];
  const core = coreTables.get(name);
  const height = schemaCardHeight(rows);
  return core
    ? [core.x, core.y, core.w, core.h - SCHEMA_TABLE_TRIM]
    : [x - SCHEMA_CARD_WIDTH / 2, y - height / 2, SCHEMA_CARD_WIDTH, height];
}

export function zoomedNodeCenter(index: number): [number, number] {
  const [x, y] = nodeCenter(index);
  return [WINDOW_CX + (x - WINDOW_CX) * SCHEMA_SCALE, WINDOW_CY + (y - WINDOW_CY) * SCHEMA_SCALE];
}

export function zoomedNodeRect(index: number): [number, number, number, number] {
  const [x, y, width, height] = nodeRect(index);
  return [
    WINDOW_CX + (x - WINDOW_CX) * SCHEMA_SCALE,
    WINDOW_CY + (y - WINDOW_CY) * SCHEMA_SCALE,
    width * SCHEMA_SCALE,
    height * SCHEMA_SCALE
  ];
}

export function inRect([x, y, width, height]: readonly number[], point: Point) {
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height;
}
