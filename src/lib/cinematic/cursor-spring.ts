import { clamp, dampingFactor } from './easing';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage';
import type { Point } from './types';

const CENTER_X = STAGE_WIDTH / 2;
const CENTER_Y = STAGE_HEIGHT / 2;

/** Home parallax clamps at the edge of the stage, even in the surrounding pin. */
export function normalizeHomePointer(stagePoint: Point): Point {
  return { x: clamp(stagePoint.x / CENTER_X - 1, -1, 1), y: clamp(stagePoint.y / CENTER_Y - 1, -1, 1) };
}

/** The same exponential follower drives the pointer's parallax, and the ring of the cursor. */
export function advanceCursor(position: Point, target: Point, dt: number, rate: number, reducedMotion = false): Point {
  if (reducedMotion) return target;

  const factor = dampingFactor(dt, rate);
  return {
    x: position.x + (target.x - position.x) * factor,
    y: position.y + (target.y - position.y) * factor
  };
}
