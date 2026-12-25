import { clamp, dampingFactor } from '@/lib/cinematic/easing';
import { clientToStage, STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';
import type { Point, StageGeometry } from '@/lib/cinematic/types';

// How fast the smoothed pointer follows, per second.
const POINTER_FOLLOW = 5;

/** The pointer as the film reads it: on the stage, normalised, and smoothed for the parallax. */
export interface HomePointer {
  stage: Point;
  normalized: Point;
  smoothed: { x: number; y: number };
  on: boolean;
}

export const createHomePointer = (): HomePointer => ({
  stage: { x: 720, y: 450 },
  normalized: { x: 0, y: 0 },
  smoothed: { x: 0, y: 0 },
  on: false
});

/** From -1 to 1 across and down the stage; past its edges, in the rest of the window, it stays at them. */
export const normalizeHomePointer = ({ x, y }: Point): Point => ({
  x: clamp((2 * x) / STAGE_WIDTH - 1, -1, 1),
  y: clamp((2 * y) / STAGE_HEIGHT - 1, -1, 1)
});

/** The pointer moved to this point, in client pixels. */
export function placeHomePointer(point: HomePointer, geometry: StageGeometry, client: Point) {
  point.stage = clientToStage(geometry, client);
  point.normalized = normalizeHomePointer(point.stage);
  point.on = true;
}

/** Ease the smoothed pointer one frame towards the real one; returns whether it is still catching up. */
export function followHomePointer(point: HomePointer, dt: number, reducedMotion: boolean): boolean {
  const follow = reducedMotion ? 1 : dampingFactor(dt, POINTER_FOLLOW);
  point.smoothed.x += (point.normalized.x - point.smoothed.x) * follow;
  point.smoothed.y += (point.normalized.y - point.smoothed.y) * follow;
  return Math.abs(point.smoothed.x - point.normalized.x) + Math.abs(point.smoothed.y - point.normalized.y) > 0.001;
}
