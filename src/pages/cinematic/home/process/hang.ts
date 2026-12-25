import type { schema } from '@/data/cinematic/home-schema';
import { clamp, easeOutCubic, lerp } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { SCHEMA_TABLE_TRIM } from './geometry';

/**
 * The schema's tables are cards that hang at depths of their own: a near one is a little larger, a little lighter and
 * moves more with the pointer. They come in as the hero's pictures left, out of depth and from every side, each turned
 * its own way, and pull themselves straight into the schema.
 */

type Table = (typeof schema.tables)[number];

/** How near each table hangs, -1 the farthest and 1 the nearest, in the schema's own order. No two neighbours are
 * alike, and the busiest one is the nearest. */
const NEAR = [0.1, 0.9, -0.6, -0.5, 1, 0.3, 0.7, -0.8, 0.5, -0.3, 0.8, -1] as const;
const GROWS = 0.06;
/** How far the farthest and the nearest table move with the pointer, in pixels, across; down it is less. */
const GIVES = [5, 26] as const;
const GIVES_DOWN = 0.7;
/** The angle between one table's way in and the next one's, which spreads them round the window. */
const ROUND = 2.399963;
/** How large a table is as it sets off: the near ones come past the viewer, the far ones up from below the words. */
const FROM_FRONT = 2.3;
const FROM_DEEP = 0.22;

export interface TablePose {
  /** From its place in the schema, in pixels. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Degrees. */
  readonly turn: number;
  readonly pitch: number;
  readonly yaw: number;
}

export const nearness = (index: number) => (NEAR[index % NEAR.length] + 1) / 2;

/** A table's pose when it has come `arrived` of its way (0 to 1). `hangs` is 1 while the tables are read, and 0 once
 * they lie on their sheet: then each is exactly in its place. */
export function tablePose(index: number, arrived: number, hangs: number, pointer: Point): TablePose {
  const near = nearness(index);
  const gives = lerp(GIVES[0], GIVES[1], near) * hangs;
  const scale = 1 + GROWS * (near * 2 - 1) * hangs;
  const away = 1 - easeOutCubic(clamp(arrived));
  const angle = index * ROUND;
  const fromFront = near > 0.5;
  const distance = fromFront ? 760 : 330;
  const lean = index % 2 ? 1 : -1;
  return {
    x: -pointer.x * gives + Math.cos(angle) * distance * 1.25 * away,
    y: -pointer.y * gives * GIVES_DOWN + Math.sin(angle) * distance * 0.8 * away,
    scale: scale * Math.exp(Math.log(fromFront ? FROM_FRONT : FROM_DEEP) * away),
    turn: lean * (16 + ((index * 7) % 5) * 5) * away,
    pitch: Math.sin(angle) * 46 * away,
    yaw: -Math.cos(angle) * 46 * away
  };
}

const middle = ({ x, y, w, h }: Table): Point => ({ x: x + w / 2, y: y + (h - SCHEMA_TABLE_TRIM) / 2 });

export interface Relation {
  /** Where the line leaves one table and meets the other, from each table's own middle. */
  readonly from: Point;
  readonly to: Point;
  readonly horizontal: boolean;
}
/** A relation runs from side to side of its two tables, or from foot to head where they stand over each other. */
export function relate(a: Table, b: Table): Relation {
  const [ac, bc] = [middle(a), middle(b)];
  const dx = bc.x - ac.x;
  const dy = bc.y - ac.y;
  const horizontal = Math.abs(dx) > Math.abs(dy) * 0.9;
  const edge = (table: Table, sign: number): Point =>
    horizontal ? { x: (sign * table.w) / 2, y: 0 } : { x: 0, y: (sign * (table.h - SCHEMA_TABLE_TRIM)) / 2 };
  return { from: edge(a, Math.sign(horizontal ? dx : dy)), to: edge(b, -Math.sign(horizontal ? dx : dy)), horizontal };
}

/** The ends of a relation and the line between them, with its two tables as they hang now. */
export function drawRelation(relation: Relation, a: Table, poseA: TablePose, b: Table, poseB: TablePose) {
  const at = (table: Table, pose: TablePose, end: Point): Point => {
    const c = middle(table);
    return { x: c.x + pose.x + end.x * pose.scale, y: c.y + pose.y + end.y * pose.scale };
  };
  const p = at(a, poseA, relation.from);
  const q = at(b, poseB, relation.to);
  const mx = relation.horizontal ? (q.x - p.x) / 2 : 0;
  const my = relation.horizontal ? 0 : (q.y - p.y) / 2;
  const points = [p.x, p.y, p.x + mx, p.y + my, q.x - mx, q.y - my, q.x, q.y].map((value) => value.toFixed(1));
  // As long as its bends make it: between the straight way and the way round its corners.
  const [straight, round] = [Math.hypot(q.x - p.x, q.y - p.y), Math.abs(q.x - p.x) + Math.abs(q.y - p.y)];
  return { p, q, length: (straight + round) / 2, path: `M${points[0]} ${points[1]}C${points.slice(2).join(' ')}` };
}
