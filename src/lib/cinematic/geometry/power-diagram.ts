import type { Point } from '../types';
import type { Bounds, Polygon } from './types';

// Clipped outlines below this count cannot bound a cell.
const MIN_POLYGON_VERTICES = 3;
// Use the first vertex when the signed area is too small for a stable centroid.
const CENTROID_AREA_EPSILON = 1e-6;
// Cap the initial squared-distance estimate at the prototype's search limit.
const GROWTH_DISTANCE_SQUARED_LIMIT = 1e12;
// Double the negative weight at most this many times to find an empty cell.
const GROWTH_EXPANSION_STEPS = 24;
// Refine the transition from empty to visible with a fixed number of bisections.
const GROWTH_BISECTION_STEPS = 10;

function hasArea({ minX, minY, maxX, maxY }: Bounds): boolean {
  return (
    Number.isFinite(minX) &&
    Number.isFinite(minY) &&
    Number.isFinite(maxX) &&
    Number.isFinite(maxY) &&
    minX < maxX &&
    minY < maxY
  );
}

/** Clip the rectangle by each weighted bisector, in site order. Lower weights shrink the cell. */
export function getPowerCell(
  index: number,
  sites: readonly Point[],
  bounds: Bounds,
  weights?: readonly number[]
): Point[] {
  const site = sites[index];
  if (!site || !hasArea(bounds)) return [];
  const { x, y } = site;
  const { minX, minY, maxX, maxY } = bounds;
  let polygon = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY }
  ];

  const weight = weights?.[index] ?? 0;
  for (let j = 0; j < sites.length; j++) {
    if (j === index) continue;
    const other = sites[j];
    const midX = (x + other.x) / 2;
    const midY = (y + other.y) / 2;
    const normalX = other.x - x;
    const normalY = other.y - y;
    const shift = (weight - (weights?.[j] ?? 0)) / 2;
    const clipped: Point[] = [];
    for (let k = 0; k < polygon.length; k++) {
      const p = polygon[k];
      const q = polygon[(k + 1) % polygon.length];
      const d1 = (p.x - midX) * normalX + (p.y - midY) * normalY - shift;
      const d2 = (q.x - midX) * normalX + (q.y - midY) * normalY - shift;
      if (d1 <= 0) clipped.push(p);
      if (d1 <= 0 !== d2 <= 0) {
        const t = d1 / (d1 - d2);
        clipped.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
    }
    if (clipped.length < MIN_POLYGON_VERTICES) return [];
    polygon = clipped;
  }
  return polygon;
}

export function getPowerCells(sites: readonly Point[], bounds: Bounds, weights?: readonly number[]): Point[][] {
  return sites.map((_, index) => getPowerCell(index, sites, bounds, weights));
}

export function polygonCentroid(polygon: Polygon): Point | undefined {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let k = 0; k < polygon.length; k++) {
    const p = polygon[k];
    const q = polygon[(k + 1) % polygon.length];
    const cross = p.x * q.y - q.x * p.y;
    area += cross;
    x += (p.x + q.x) * cross;
    y += (p.y + q.y) * cross;
  }
  area /= 2;
  if (Math.abs(area) < CENTROID_AREA_EPSILON) return polygon[0];
  return { x: x / (6 * area), y: y / (6 * area) };
}

/** Ease the appended site's weight from an empty cell toward its full size.
 *
 * Pass a distinct appended site to get an empty start. A coincident site's weight
 * stays zero in the reference. Calculate the growth weight before adding the pointer site.
 */
export function growPowerCellWeight(sites: readonly Point[], bounds: Bounds, easedProgress: number): number {
  const index = sites.length - 1;
  if (index < 1 || !hasArea(bounds)) return 0;

  const site = sites[index];
  let nearestDistanceSquared = GROWTH_DISTANCE_SQUARED_LIMIT;
  for (let j = 0; j < index; j++) {
    const other = sites[j];
    nearestDistanceSquared = Math.min(nearestDistanceSquared, (other.x - site.x) ** 2 + (other.y - site.y) ** 2);
  }

  const weights = sites.map(() => 0);
  let empty = -nearestDistanceSquared;
  weights[index] = empty;
  for (
    let k = 0;
    k < GROWTH_EXPANSION_STEPS && getPowerCell(index, sites, bounds, weights).length >= MIN_POLYGON_VERTICES;
    k++
  ) {
    empty *= 2;
    weights[index] = empty;
  }

  let visible = empty / 2;
  for (let k = 0; k < GROWTH_BISECTION_STEPS; k++) {
    const mid = (visible + empty) / 2;
    weights[index] = mid;
    if (getPowerCell(index, sites, bounds, weights).length >= MIN_POLYGON_VERTICES) visible = mid;
    else empty = mid;
  }

  return empty * (1 - easedProgress);
}

function vertexKey(point: Point, scale: number): string {
  return Math.round(point.x * scale) + ',' + Math.round(point.y * scale);
}

/** A shared vertex rounded to a whole stage pixel also counts as a neighbour. */
export function findPowerCellNeighbors(cells: readonly Polygon[], index: number): Set<number> {
  const neighbors = new Set<number>();
  const polygon = cells[index];
  if (!polygon?.length) return neighbors;

  const vertices = new Set(polygon.map((point) => vertexKey(point, 1)));
  cells.forEach((cell, i) => {
    if (i !== index && cell.some((point) => vertices.has(vertexKey(point, 1)))) neighbors.add(i);
  });
  return neighbors;
}

/** The wall junction markers use half-pixel precision and first-appearance order. */
export function findPowerCellJunctions(cells: readonly Polygon[]): Point[] {
  const visits = new Map<string, number>();
  for (const cell of cells) {
    for (const point of cell) {
      const key = vertexKey(point, 2);
      visits.set(key, (visits.get(key) ?? 0) + 1);
    }
  }

  const junctions: Point[] = [];
  for (const [key, count] of visits) {
    if (count < 3) continue;
    const [x, y] = key.split(',');
    junctions.push({ x: Number(x) / 2, y: Number(y) / 2 });
  }
  return junctions;
}
