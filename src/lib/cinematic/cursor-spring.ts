import { clamp, dampingFactor } from './easing';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage';
import type { Point } from './types';

const CENTER_X = STAGE_WIDTH / 2;
const CENTER_Y = STAGE_HEIGHT / 2;
const NEUTRAL: Point = { x: 0, y: 0 };

/** Home parallax clamps at the edge of the stage, even in the surrounding pin. */
export function normalizeHomePointer(stagePoint: Point): Point {
  return { x: clamp(stagePoint.x / CENTER_X - 1, -1, 1), y: clamp(stagePoint.y / CENTER_Y - 1, -1, 1) };
}

/** The project tilts past the stage edge where its viewport has letterboxing. */
export function projectPointerTarget(stagePoint: Point | null, reducedMotion: boolean): Point {
  if (!stagePoint || reducedMotion) return NEUTRAL;

  return { x: (stagePoint.x - CENTER_X) / CENTER_X, y: (stagePoint.y - CENTER_Y) / CENTER_Y };
}

/** The same exponential follower drives the pointer's parallax, the home ring and each project dot. */
export function advanceCursor(position: Point, target: Point, dt: number, rate: number, reducedMotion = false): Point {
  if (reducedMotion) return target;

  const factor = dampingFactor(dt, rate);
  return {
    x: position.x + (target.x - position.x) * factor,
    y: position.y + (target.y - position.y) * factor
  };
}
