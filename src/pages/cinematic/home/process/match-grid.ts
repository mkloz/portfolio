import { clamp, easeInOutCubic as io, lerp, segmentProgress as seg } from '@/lib/cinematic/easing';
import { MATCH_GROUP_SIZE, MATCH_PAIR_COUNT, type MatchSimulation } from '@/lib/cinematic/matching/beam-search';
import type { Point } from '@/lib/cinematic/types';

import { WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';

// Pair matrix origin and cell side, in the 1040×600 window.
const GRID_X = 64;
const GRID_Y = 50;
const PAIR_CELL = 9.2;
/** A cell of the finished group's own grid, which opens to about the size the whole matrix had. */
const GROUP_CELL = 76;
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
  if (x >= positions.length * PAIR_CELL || y >= positions.length * PAIR_CELL) return null;
  const inverse: number[] = [];
  positions.forEach((position, id) => {
    inverse[Math.round(position)] = id;
  });
  const row = inverse[Math.floor(y / PAIR_CELL)];
  const column = inverse[Math.floor(x / PAIR_CELL)];
  return row === undefined || column === undefined ? null : { row, column };
}

export function drawMatchGrid(
  context: CanvasRenderingContext2D,
  density: number,
  simulation: MatchSimulation,
  progress: number,
  hover: PairHit | null
): GridPaint {
  const { participantCount: count, scores, pairRanks } = simulation;
  context.setTransform(density, 0, 0, density, 0, 0);
  context.clearRect(0, 0, WINDOW_WIDTH, WINDOW_HEIGHT);
  const appearance = seg(progress, 0, 0.1),
    fillProgress = seg(progress, 0.08, 0.44),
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
    gridOpacity = appearance,
    groupCell = lerp(PAIR_CELL, GROUP_CELL, finalProgress),
    moving = step < 5 && beamProgress > 0 ? pickedMembers[step] : -1,
    inFinalGroup = (row: number) => finalProgress > 0 && matched.has(row);
  const cell = (row: number, column: number, cs: number) => {
    const x = GRID_X + positions[column] * cs,
      y = GRID_Y + positions[row] * cs;
    let shade;
    if (row === column) shade = 10;
    else {
      const pairRank = pairRanks[row * count + column];
      if (pairRank >= shown) shade = 16;
      else {
        const score = scores[row * count + column],
          q = clamp((score - 38) / 55);
        shade = 22 + q * q * 210;
        const age = shown - pairRank;
        if (age < 70 && fillProgress < 1) shade = lerp(255, shade, age / 70);
      }
    }
    return [x, y, shade];
  };
  for (let row = 0; row < count; row++)
    for (let column = 0; column < count; column++) {
      if (inFinalGroup(row) && inFinalGroup(column)) continue;
      const [x, y, value] = cell(row, column, PAIR_CELL);
      const shade = Math.round(value * gridOpacity * (1 - finalProgress));
      if (shade < 2) continue;
      context.fillStyle = `rgb(${shade},${shade},${shade})`;
      context.fillRect(x + 0.5, y + 0.5, PAIR_CELL - 1, PAIR_CELL - 1);
    }
  // the person being picked: their row and column slide into the corner
  if (moving >= 0 && stepProgress > 0 && stepProgress < 1) {
    context.save();
    context.strokeStyle = 'rgba(255,255,255,.85)';
    context.lineWidth = 1.2;
    context.shadowColor = '#fff';
    context.shadowBlur = 8;
    context.strokeRect(GRID_X, GRID_Y + positions[moving] * PAIR_CELL, count * PAIR_CELL, PAIR_CELL);
    context.strokeRect(GRID_X + positions[moving] * PAIR_CELL, GRID_Y, PAIR_CELL, count * PAIR_CELL);
    context.restore();
  }
  // you: the first row and column
  if (fillProgress > 0 && beamProgress < 1) {
    const a = 0.6 * (1 - beamProgress);
    context.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    context.lineWidth = 1;
    context.strokeRect(GRID_X, GRID_Y + positions[anchor] * PAIR_CELL, count * PAIR_CELL, PAIR_CELL);
    context.strokeRect(GRID_X + positions[anchor] * PAIR_CELL, GRID_Y, PAIR_CELL, count * PAIR_CELL);
  }
  // the group: a corner block that grows by one person per step, then opens up to show every score inside it
  if (finalProgress > 0) {
    context.font = "600 17px 'Cinematic DM Sans', sans-serif";
    context.textAlign = 'center';
    for (const row of matchedGroup)
      for (const column of matchedGroup) {
        const [x, y, value] = cell(row, column, groupCell);
        const shade = Math.round(value);
        context.fillStyle = `rgb(${shade},${shade},${shade})`;
        context.fillRect(x + 1, y + 1, groupCell - 2, groupCell - 2);
        if (row !== column && finalProgress > 0.55) {
          context.fillStyle =
            shade > 140
              ? `rgba(0,0,0,${seg(finalProgress, 0.55, 1)})`
              : `rgba(255,255,255,${seg(finalProgress, 0.55, 1)})`;
          context.fillText(String(scores[row * count + column]), x + groupCell / 2, y + groupCell / 2 + 6);
        }
      }
    context.textAlign = 'start';
  }
  const activeCell = finalProgress > 0 ? groupCell : PAIR_CELL;

  if (hover && appearance >= 1) {
    const { row: hoverRow, column: hoverColumn } = hover,
      inBlock = finalProgress > 0.5 && matched.has(hoverRow) && matched.has(hoverColumn),
      hoverCell = inBlock ? groupCell : PAIR_CELL,
      len = inBlock ? 6 : count;
    context.save();
    context.strokeStyle = 'rgba(255,255,255,.9)';
    context.lineWidth = 1;
    context.strokeRect(GRID_X, GRID_Y + positions[hoverRow] * hoverCell, len * hoverCell, hoverCell);
    context.strokeRect(GRID_X + positions[hoverColumn] * hoverCell, GRID_Y, hoverCell, len * hoverCell);
    const pairRank = pairRanks[hoverRow * count + hoverColumn];
    if (hoverRow !== hoverColumn && (pairRank < shown || inBlock)) {
      const person = (x: number) => (x !== anchor ? `person ${x + 1}` : 'you'),
        label = `${person(hoverRow)[0].toUpperCase() + person(hoverRow).slice(1)} and ${person(hoverColumn)}: ${scores[hoverRow * count + hoverColumn]}`;
      context.font = "500 12px 'Cinematic DM Sans', sans-serif";
      const labelWidth = context.measureText(label).width + 18,
        x = Math.min(GRID_X + positions[hoverColumn] * hoverCell + hoverCell + 10, 560 - labelWidth),
        y = GRID_Y + positions[hoverRow] * hoverCell - 30;
      context.fillStyle = '#fff';
      context.beginPath();
      if (context.roundRect) context.roundRect(x, Math.max(6, y), labelWidth, 24, 6);
      else context.rect(x, Math.max(6, y), labelWidth, 24);
      context.fill();
      context.fillStyle = '#000';
      context.fillText(label, x + 9, Math.max(6, y) + 16);
    }
    context.restore();
  }
  context.fillStyle = `rgba(255,255,255,${gridOpacity.toFixed(3)})`;
  context.font = "600 12px 'Cinematic DM Sans', sans-serif";
  context.textAlign = 'right';
  context.fillText('You', GRID_X - 10, GRID_Y + positions[anchor] * activeCell + activeCell / 2 + 4);
  context.textAlign = 'start';
  if (beamProgress > 0) {
    const n = finalProgress > 0 ? 6 : 1 + step + (step < 5 ? stepProgress : 0),
      sz = n * activeCell;
    context.save();
    context.shadowColor = 'rgba(255,255,255,.9)';
    context.shadowBlur = 14 + 10 * finalProgress;
    context.strokeStyle = '#fff';
    context.lineWidth = 1.6;
    context.strokeRect(GRID_X - 2, GRID_Y - 2, sz + 4, sz + 4);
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
