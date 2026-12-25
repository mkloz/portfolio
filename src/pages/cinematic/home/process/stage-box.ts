import type { Quad } from '@/components/glass/quad';
import { type GlassBox, type GlassShape, sheetShape } from '@/components/motion/cursor';
import { STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';
import type { Point, StageGeometry } from '@/lib/cinematic/types';

/** Between the edge of a sheet of the build and what is printed on it. */
const SHEET_MARGIN = 7;
type Corner = readonly [x: number, y: number];
interface SceneBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
/** A box of the build, `x` and `y` its middle on the stage before the build grows, as the pointer's glass takes it. */
export function stageBox(
  geometry: StageGeometry,
  { x, y, width, height }: SceneBox,
  radius: number,
  room = 0
): GlassShape & { readonly kind: 'panel' } {
  const { grow, scale, clientRect } = geometry;
  const size = grow * scale;
  return {
    x: clientRect.left + (STAGE_WIDTH / 2) * scale + (x - STAGE_WIDTH / 2) * size,
    y: clientRect.top + (STAGE_HEIGHT / 2) * scale + (y - STAGE_HEIGHT / 2) * size,
    width: width * size + 2 * room,
    height: height * size + 2 * room,
    radius: radius * size + room,
    angle: 0,
    kind: 'panel'
  };
}

/** A sheet of the build that is turned in space, from its corners on the stage before the build grows. */
export function stageSheet(
  { grow, scale, clientRect }: StageGeometry,
  corners: readonly Corner[],
  radius: number,
  margin = SHEET_MARGIN
): GlassBox {
  const size = grow * scale;
  const seen = corners.map(([x, y]) => ({
    x: clientRect.left + (STAGE_WIDTH / 2) * scale + (x - STAGE_WIDTH / 2) * size,
    y: clientRect.top + (STAGE_HEIGHT / 2) * scale + (y - STAGE_HEIGHT / 2) * size
  }));
  return sheetShape(seen as unknown as Quad, radius * size, margin * size);
}

/** The smoothed pointer from -1 to 1 across and up the window, as the graphics card has it, and how much wider than high
 * the window is. */
export function inWindow({ x, y }: Point, { viewport, scale, offsetX, offsetY }: StageGeometry) {
  const { width, height } = viewport;
  return {
    x: (2 * (offsetX + (scale * STAGE_WIDTH * (x + 1)) / 2)) / width - 1,
    y: 1 - (2 * (offsetY + (scale * STAGE_HEIGHT * (y + 1)) / 2)) / height,
    wide: width / height
  };
}
