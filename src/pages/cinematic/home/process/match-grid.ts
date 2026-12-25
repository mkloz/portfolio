import { clamp, easeInOutCubic as io, lerp, segmentProgress as seg } from '@/lib/cinematic/easing';
import { MATCH_GROUP_SIZE, MATCH_PAIR_COUNT, type MatchSimulation } from '@/lib/cinematic/matching/beam-search';
import { MATCH_PARTICIPANT_COUNT } from '@/lib/cinematic/matching/scoring';
import type { Point } from '@/lib/cinematic/types';

import { WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';

// Pair matrix origin and cell side, in the 1040×600 window.
export const GRID_X = 64;
export const GRID_Y = 50;
const PAIR_CELL = 9.2;
/** The whole matrix's place in the window, for the layer that takes the keyboard. */
export const GRID_FRAME = { left: GRID_X, top: GRID_Y, width: MATCH_PARTICIPANT_COUNT * PAIR_CELL } as const;
/** How far the rest of the grid steps back from the row and the column pointed at. */
const STEP_BACK = 0.7;
/** From a pair's cell to its score, clear of the ring round the pointer, and where the numbers beside begin. */
const SCORE_GAP = 26;
const SCORE_LIMIT = 590;
/** A cell of the finished group's own grid, which opens to about the size the whole matrix had. */
export const GROUP_CELL = 76;
/** The black between two squares, and a square's corners: both open up with the group. */
const opened = (cell: number) => (cell - PAIR_CELL) / (GROUP_CELL - PAIR_CELL);
const gapOf = (cell: number) => lerp(1.4, 7, opened(cell));
const cornerOf = (cell: number) => lerp(1.6, 13, opened(cell));
export const SQUARE = { gap: gapOf(GROUP_CELL), corner: cornerOf(GROUP_CELL) } as const;
export const SCORE_FONT = "400 27px 'Cinematic Anton', sans-serif";
/** Two and a half thousand cells are drawn in a frame, each in one of these. */
export const GREYS = Array.from({ length: 256 }, (_, tone) => `rgb(${tone},${tone},${tone})`);
/** How light a pair of the finished group is: the better the score, the lighter. */
const quality = (score: number) => clamp((score - 38) / 55);
const paired = (score: number) => 165 + quality(score) * 90;
const ONESELF = 24;
export function groupShade({ matchedGroup, participantCount, scores }: MatchSimulation, row: number, column: number) {
  return row === column ? ONESELF : paired(scores[matchedGroup[row] * participantCount + matchedGroup[column]]);
}
export interface PairHit {
  readonly row: number;
  readonly column: number;
}
export interface GridPaint {
  readonly positions: Float32Array;
  readonly finalProgress: number;
  readonly groupCell: number;
  readonly order: readonly number[];
  readonly shown: number;
  readonly groupSize: number;
}

export function hitPair(point: Point, layout: GridPaint): PairHit | null {
  const { finalProgress, groupCell, order, positions } = layout;
  const x = point.x - GRID_X;
  const y = point.y - GRID_Y;
  if (x < 0 || y < 0) return null;
  if (finalProgress > 0.5 && x < MATCH_GROUP_SIZE * groupCell && y < MATCH_GROUP_SIZE * groupCell) {
    return { row: order[Math.floor(y / groupCell)], column: order[Math.floor(x / groupCell)] };
  }
  // Once the group has opened up, nothing of the matrix is left round it.
  if (finalProgress > 0.5) return null;
  if (x >= positions.length * PAIR_CELL || y >= positions.length * PAIR_CELL) return null;
  const people = peopleInOrder(positions);
  const row = people[Math.floor(y / PAIR_CELL)];
  const column = people[Math.floor(x / PAIR_CELL)];
  return row === undefined || column === undefined ? null : { row, column };
}

/** Where a pair's square is in the window: its middle, its side and its corners. */
export function pairBox({ row, column }: PairHit, { positions, finalProgress, groupCell }: GridPaint) {
  const cell = finalProgress > 0.5 ? groupCell : PAIR_CELL;
  return {
    x: GRID_X + (positions[column] + 0.5) * cell,
    y: GRID_Y + (positions[row] + 0.5) * cell,
    side: cell - gapOf(cell),
    radius: cornerOf(cell)
  };
}

/** Who stands at each row, and at the column of the same number. */
function peopleInOrder(positions: Float32Array) {
  const people: number[] = [];
  positions.forEach((position, id) => {
    people[Math.round(position)] = id;
  });
  return people;
}

/** The pair a step away, for the arrow keys; from nothing, the visitor's own best match in the first row. */
export function stepPair(from: PairHit | null, down: number, across: number, layout: GridPaint): PairHit {
  const people = layout.finalProgress > 0.5 ? layout.order.slice(0, MATCH_GROUP_SIZE) : peopleInOrder(layout.positions);
  if (!from || !people.includes(from.row) || !people.includes(from.column))
    return { row: people[0], column: people[1] };
  const step = (id: number, by: number) => people[clamp(people.indexOf(id) + by, 0, people.length - 1)];
  return { row: step(from.row, down), column: step(from.column, across) };
}

export function drawMatchGrid(
  context: CanvasRenderingContext2D,
  density: number,
  simulation: MatchSimulation,
  progress: number,
  hover: PairHit | null,
  /** How far the pair pointed at has come out of the rest, 0 to 1. */
  light = 0
): GridPaint {
  const { participantCount: count, scores, pairRanks } = simulation;
  context.setTransform(density, 0, 0, density, 0, 0);
  context.clearRect(0, 0, WINDOW_WIDTH, WINDOW_HEIGHT);
  const fillProgress = seg(progress, 0.08, 0.44),
    beamProgress = seg(progress, 0.48, 0.86),
    finalProgress = io(seg(progress, 0.86, 1));
  const matchedGroup = simulation.matchedGroup,
    anchor = matchedGroup[0],
    pickedMembers = matchedGroup.slice(1),
    matched = new Set(matchedGroup);
  // rows and columns slide: after step steps, you and the first step chosen people sit in the top-left corner
  const beamStep = beamProgress * 5,
    step = Math.min(5, Math.floor(beamStep)),
    stepProgress = step >= 5 ? 0 : io(beamStep - step);
  const orderedPeople = (n: number) => {
    const front = [anchor, ...pickedMembers.slice(0, n)];
    const rest = [];
    for (let row = 0; row < count; row++) if (!front.includes(row)) rest.push(row);
    return front.concat(rest);
  };
  const from = new Float32Array(count),
    to = new Float32Array(count);
  orderedPeople(step).forEach((id, ix) => (from[id] = ix));
  orderedPeople(Math.min(5, step + 1)).forEach((id, ix) => (to[id] = ix));
  const positions = new Float32Array(count);
  for (let row = 0; row < count; row++) positions[row] = lerp(from[row], to[row], stepProgress);
  const shown = Math.round(MATCH_PAIR_COUNT * fillProgress),
    groupCell = lerp(PAIR_CELL, GROUP_CELL, finalProgress),
    moving = step < 5 && beamProgress > 0 ? pickedMembers[step] : -1,
    inFinalGroup = (row: number) => finalProgress > 0 && matched.has(row);
  const focus = hover ? light : 0;
  /** A cell's shade with a pair pointed at: its row and column come up a little, the rest steps back. */
  const lit = (row: number, column: number, shade: number) => {
    if (!focus || !hover) return shade;
    const across = row === hover.row;
    const down = column === hover.column;
    if (across && down) return row === column ? shade : lerp(shade, 255, focus);
    return across || down ? lerp(shade, Math.min(255, shade * 1.3 + 12), focus) : shade * (1 - STEP_BACK * focus);
  };
  // You and the ones chosen so far, and how white each has turned: the one being picked turns on the way to the corner.
  const chosen = new Map<number, number>([[anchor, beamProgress > 0 ? 1 : 0]]);
  pickedMembers.slice(0, step).forEach((id) => chosen.set(id, 1));
  if (moving >= 0) chosen.set(moving, stepProgress);
  /** The row and the column of the one being picked light up as they slide; yours are a little lighter throughout. */
  const sliding = moving >= 0 ? clamp(4 * Math.min(stepProgress, 1 - stepProgress)) : 0;
  const shadeOf = (row: number, column: number) => {
    if (row === column) return ONESELF;
    const pairRank = pairRanks[row * count + column];
    if (pairRank >= shown) return 27;
    const score = scores[row * count + column];
    const q = quality(score);
    let shade = 38 + q * q * 200;
    const age = shown - pairRank;
    if (age < 70 && fillProgress < 1) shade = lerp(255, shade, age / 70);
    shade = lerp(shade, 255, row === anchor || column === anchor ? 0.2 * (1 - beamProgress) : 0);
    shade = lerp(shade, 255, row === moving || column === moving ? 0.55 * sliding : 0);
    return lerp(shade, paired(score), Math.min(chosen.get(row) ?? 0, chosen.get(column) ?? 0));
  };
  const gap = gapOf(PAIR_CELL);
  for (let row = 0; row < count; row++) {
    const y = GRID_Y + positions[row] * PAIR_CELL;
    for (let column = 0; column < count; column++) {
      if (inFinalGroup(row) && inFinalGroup(column)) continue;
      const shade = Math.round(lit(row, column, shadeOf(row, column)) * (1 - finalProgress));
      if (shade < 2) continue;
      const x = GRID_X + positions[column] * PAIR_CELL;
      context.fillStyle = GREYS[shade];
      context.fillRect(x + gap / 2, y + gap / 2, PAIR_CELL - gap, PAIR_CELL - gap);
    }
  }
  // the group: a corner block that grows by one person per step, then opens up to show every score inside it
  if (finalProgress > 0) {
    const room = gapOf(groupCell);
    context.font = SCORE_FONT;
    context.textAlign = 'center';
    for (const row of matchedGroup)
      for (const column of matchedGroup) {
        const [x, y] = [GRID_X + positions[column] * groupCell, GRID_Y + positions[row] * groupCell];
        const shade = Math.round(lit(row, column, shadeOf(row, column)));
        const aside = hover && row !== hover.row && column !== hover.column ? 1 - STEP_BACK * focus : 1;
        context.fillStyle = GREYS[shade];
        context.beginPath();
        context.roundRect(x + room / 2, y + room / 2, groupCell - room, groupCell - room, cornerOf(groupCell));
        context.fill();
        if (row !== column && finalProgress > 0.55) {
          context.fillStyle =
            shade > 140
              ? `rgba(0,0,0,${seg(finalProgress, 0.55, 1)})`
              : `rgba(255,255,255,${seg(finalProgress, 0.55, 1) * aside})`;
          context.fillText(String(scores[row * count + column]), x + groupCell / 2, y + groupCell / 2 + 10);
        }
      }
    context.textAlign = 'start';
  }
  const activeCell = finalProgress > 0 ? groupCell : PAIR_CELL;

  const inBlock = finalProgress > 0.5;
  const label = "600 13px 'Cinematic DM Sans', sans-serif";
  const middle = (id: number, cellSize: number) => positions[id] * cellSize + cellSize / 2;
  // You, at the head of your own row; it gives way to the name of the row pointed at when that lands on it.
  const named = focus && hover ? hover.row : anchor;
  const clear = Math.abs(middle(named, activeCell) - middle(anchor, activeCell)) >= 28;
  if (named === anchor || clear) {
    context.fillStyle = `rgba(255,255,255,${(named === anchor ? 1 : 1 - 0.6 * focus).toFixed(3)})`;
    context.font = label;
    context.textAlign = 'right';
    context.fillText('You', GRID_X - 10, GRID_Y + middle(anchor, activeCell) + 4);
    context.textAlign = 'start';
  }
  // The pair pointed at: a name at the head of its row, a name at the head of its column, and their score where the
  // two meet.
  if (focus && hover) {
    const { row: hoverRow, column: hoverColumn } = hover;
    const hoverCell = inBlock ? groupCell : PAIR_CELL;
    const x = GRID_X + middle(hoverColumn, hoverCell);
    const y = GRID_Y + middle(hoverRow, hoverCell);
    context.save();
    context.font = label;
    context.fillStyle = `rgba(255,255,255,${focus.toFixed(3)})`;
    if (hoverRow !== anchor) {
      context.textAlign = 'right';
      context.fillText('Person', GRID_X - 10, y - 3);
      context.fillText(String(hoverRow + 1), GRID_X - 10, y + 11);
    }
    context.textAlign = 'center';
    context.fillText(hoverColumn === anchor ? 'You' : `Person ${hoverColumn + 1}`, x, GRID_Y - 9);
    if (!inBlock && hoverRow !== hoverColumn && pairRanks[hoverRow * count + hoverColumn] < shown) {
      const score = String(scores[hoverRow * count + hoverColumn]);
      context.font = "400 34px 'Cinematic Anton', sans-serif";
      const width = context.measureText(score).width;
      const right = x + SCORE_GAP + width <= SCORE_LIMIT;
      context.textAlign = right ? 'left' : 'right';
      const at = right ? x + SCORE_GAP : x - SCORE_GAP;
      context.lineJoin = 'round';
      context.lineWidth = 7;
      context.strokeStyle = `rgba(6,6,6,${(0.9 * focus).toFixed(3)})`;
      context.strokeText(score, at, y + 13);
      context.fillText(score, at, y + 13);
    }
    context.restore();
  }
  return {
    positions,
    finalProgress,
    groupCell,
    order: orderedPeople(MATCH_GROUP_SIZE - 1),
    shown,
    groupSize: beamProgress > 0 ? Math.min(MATCH_GROUP_SIZE, 1 + step + (stepProgress > 0.5 ? 1 : 0)) : 1
  };
}
