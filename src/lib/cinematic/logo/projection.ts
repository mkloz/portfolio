import { easeSegment, segmentProgress } from '../easing';
import type { Point } from '../types';
import { LOGO_PLATE_MAX, LOGO_PLATE_MIN, LOGO_PLATE_SIZE, LOGO_SCALE } from './plate-layout';

// The source rotates local coordinates about (60, 60), then places the mark on the stage.
const PIVOT = 60;
const STAGE_ORIGIN_X = 48 + 44 * LOGO_SCALE;
const STAGE_ORIGIN_Y = 100 + 44 * LOGO_SCALE;
const CAMERA_DISTANCE = 260;

// Static tilt is present at rest. Scroll flattens the plates early in the hand-off.
const YAW_AT_REST = -0.03;
const PITCH_AT_REST = 0.025;
const YAW_POINTER_RANGE = 0.17;
const PITCH_POINTER_RANGE = -0.12;
const TILT_FLATTEN_END = 0.14;

export interface LogoProjectedPoint extends Point {
  readonly perspective: number;
}

export interface LogoProjection {
  readonly tilt: number;
  /** Project a local point and depth to stage coordinates. */
  readonly project: (x: number, y: number, z: number) => LogoProjectedPoint;
}

export type LogoTransform = [a: number, b: number, c: number, d: number, e: number, f: number];

export function logoHandoff(screens: number, reducedMotion: boolean): number {
  // The hand-off spans one viewport height. Reduced motion switches at its midpoint.
  return reducedMotion ? (screens > 0.8 ? 1 : 0) : segmentProgress(screens, 0.3, 1.3);
}

export function createLogoProjection(handoff: number, smoothedPointer: Point): LogoProjection {
  const tilt = 1 - easeSegment(handoff, [0, TILT_FLATTEN_END]);
  const yaw = (smoothedPointer.x * YAW_POINTER_RANGE + YAW_AT_REST) * tilt;
  const pitch = (smoothedPointer.y * PITCH_POINTER_RANGE + PITCH_AT_REST) * tilt;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);

  return {
    tilt,
    project(u, v, depth) {
      const x = u - PIVOT;
      const y = v - PIVOT;
      const projectedX = x * cosYaw + depth * sinYaw;
      const yawDepth = -x * sinYaw + depth * cosYaw;
      const projectedY = y * cosPitch - yawDepth * sinPitch;
      const cameraDepth = y * sinPitch + yawDepth * cosPitch;
      const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE - cameraDepth);
      return {
        x: STAGE_ORIGIN_X + projectedX * LOGO_SCALE * perspective,
        y: STAGE_ORIGIN_Y + projectedY * LOGO_SCALE * perspective,
        perspective
      };
    }
  };
}

export function logoPlateTransform(
  projection: LogoProjection,
  plateDepth: number,
  rasterScale: number,
  canvasScale: number
): { readonly transform: LogoTransform; readonly shade: number } {
  const depth = plateDepth * projection.tilt;
  const leftTop = projection.project(LOGO_PLATE_MIN, LOGO_PLATE_MIN, depth);
  const rightTop = projection.project(LOGO_PLATE_MAX, LOGO_PLATE_MIN, depth);
  const leftBottom = projection.project(LOGO_PLATE_MIN, LOGO_PLATE_MAX, depth);
  const rasterExtent = LOGO_PLATE_SIZE * rasterScale;
  return {
    transform: [
      (canvasScale * (rightTop.x - leftTop.x)) / rasterExtent,
      (canvasScale * (rightTop.y - leftTop.y)) / rasterExtent,
      (canvasScale * (leftBottom.x - leftTop.x)) / rasterExtent,
      (canvasScale * (leftBottom.y - leftTop.y)) / rasterExtent,
      canvasScale * leftTop.x,
      canvasScale * leftTop.y
    ],
    shade: logoPerspectiveShade(projection.project(PIVOT, PIVOT, depth).perspective)
  };
}

export function logoPerspectiveShade(perspective: number): number {
  return 0.6 + 0.4 * perspective;
}
