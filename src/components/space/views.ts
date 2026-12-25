import type { StageGeometry } from '@/lib/cinematic/types';

import { LIGHT, type Light, type Matrix } from './pile';

/** The depth buffer holds what is between these, as shares of the distance at which things have their own size. */
const NEAREST = 0.12;
const FARTHEST = 9;
const DEPTH = [1 + (2 * NEAREST) / (FARTHEST - NEAREST), (-2 * FARTHEST * NEAREST) / (FARTHEST - NEAREST)] as const;

type Row = readonly [number, number, number, number];
/** The rows that give a point's place across and down the stage and its distance, each times that distance. */
function toWindow({ viewport, scale, offsetX, offsetY }: StageGeometry, across: Row, down: Row, far: Row): Matrix {
  const { width, height } = viewport;
  const matrix = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    matrix[4 * i] = (2 / width) * (offsetX * far[i] + scale * across[i]) - far[i];
    matrix[4 * i + 1] = far[i] - (2 / height) * (offsetY * far[i] + scale * down[i]);
    matrix[4 * i + 2] = DEPTH[0] * far[i] + (i === 3 ? DEPTH[1] : 0);
    matrix[4 * i + 3] = far[i];
  }
  return matrix;
}

/** How far the viewer is from the stage. */
export const AIR_DISTANCE = 1400;
/**
 * The space behind the stage, in the stage's units from its middle: `z` is 0 on the stage, less than 0 behind it. The
 * viewer looks in as through a window, from (x, y): what is deep moves with them, and what is on the stage does not.
 */
export function airView(geometry: StageGeometry, x: number, y: number): Matrix {
  const far: Row = [0, 0, -1 / AIR_DISTANCE, 1];
  const through = (axis: 0 | 1, eye: number, middle: number): Row => [
    axis === 0 ? 1 : 0,
    axis === 1 ? 1 : 0,
    (middle + eye) * far[2],
    middle
  ];
  return toWindow(geometry, through(0, x, geometry.baseWidth / 2), through(1, y, geometry.baseHeight / 2), far);
}

/** The build's own camera: its matrix, and the perspective its window has on the stage (backend-geometry.ts). */
export function buildView(
  geometry: StageGeometry,
  matrix: DOMMatrix,
  distance: number,
  middle: readonly [number, number],
  vanishing: readonly [number, number]
): Matrix {
  const { grow, baseWidth, baseHeight } = geometry;
  const { m11, m12, m13, m21, m22, m23, m31, m32, m33, m41, m42, m43 } = matrix;
  const far: Row = [-m13 / distance, -m23 / distance, -m33 / distance, 1 - m43 / distance];
  const along = (row: Row, from: number, to: number, centre: number): Row => {
    const place = row.map(
      (value, i) => grow * (value - (i === 3 ? from : 0)) + (centre + grow * (to - centre)) * far[i]
    );
    return [place[0], place[1], place[2], place[3]];
  };
  return toWindow(
    geometry,
    along([m11, m21, m31, m41], middle[0], vanishing[0], baseWidth / 2),
    along([m12, m22, m32, m42], middle[1], vanishing[1], baseHeight / 2),
    far
  );
}

/** A thing of its own in a view: at this place, turned about its level axis, its upright one and in its own plane, in
 * radians; and the light as it falls on the thing. */
export function placed(
  view: Matrix,
  [x, y, z]: readonly [number, number, number],
  [pitch, yaw, roll]: readonly [number, number, number]
): { view: Matrix; light: Light } {
  const [sp, cp, sy, cy, sr, cr] = [pitch, yaw, roll].flatMap((angle) => [Math.sin(angle), Math.cos(angle)]);
  const axes = [
    [cr * cy + sr * sy * sp, sr * cp, -cr * sy + sr * cy * sp],
    [-sr * cy + cr * sy * sp, cr * cp, sr * sy + cr * cy * sp],
    [cp * sy, -sp, cp * cy]
  ];
  const own = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    axes.forEach((axis, k) => {
      own[4 * k + i] = view[i] * axis[0] + view[4 + i] * axis[1] + view[8 + i] * axis[2];
    });
    own[12 + i] = view[i] * x + view[4 + i] * y + view[8 + i] * z + view[12 + i];
  }
  const [a, b, c] = axes.map((axis) => axis[0] * LIGHT[0] + axis[1] * LIGHT[1] + axis[2] * LIGHT[2]);
  return { view: own, light: [a, b, c] };
}
