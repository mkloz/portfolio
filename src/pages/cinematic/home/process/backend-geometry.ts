import { buildView } from '@/components/space/views';
import { schema } from '@/data/cinematic/home-schema';
import type { Point, StageGeometry } from '@/lib/cinematic/types';

import { WINDOW_CX, WINDOW_CY, WINDOW_HEIGHT, WINDOW_WIDTH, zoomedNodeCenter, zoomedNodeRect } from './geometry';

// CSS perspective and perspective-origin for the backend's 3D sheets.
const PERSPECTIVE_DISTANCE = 2600;
const PERSPECTIVE_STAGE_Y = 390;
const STAGE_CENTER_X = 720;
const PERSPECTIVE_WINDOW_Y = 240;

const [COLUMNS, , TILE_WIDTH, TILE_HEIGHT, GRID_X, GRID_Y, GAP_X, GAP_Y] = schema.grid;
export { TILE_HEIGHT, TILE_WIDTH };
const slotAt = (slot: number) =>
  [
    GRID_X + (slot % COLUMNS) * (TILE_WIDTH + GAP_X) + TILE_WIDTH / 2,
    GRID_Y + Math.floor(slot / COLUMNS) * (TILE_HEIGHT + GAP_Y) + TILE_HEIGHT / 2
  ] as const;
const nearestFirst = (tables: readonly number[], slot: number) => {
  const [x, y] = slotAt(slot);
  const away = new Map(
    tables.map((index) => {
      const [left, top] = zoomedNodeCenter(index);
      return [index, Math.hypot(left - x, top - y)];
    })
  );
  return [...tables].sort((a, b) => (away.get(a) ?? 0) - (away.get(b) ?? 0));
};
export const modules = schema.use.map(([name, routes, tables, slot]) => ({
  name,
  routes,
  centerX: slotAt(slot)[0],
  centerY: slotAt(slot)[1],
  /** The tables it uses, the ones under it first. */
  tables: nearestFirst(tables, slot)
}));
/** Where each route of a module has its dot, from the middle of the module's tile: in rows, from the foot up. */
const DOTS_IN_ROW = 12;
const DOT_STEP = 10.2;
export const routePins = (routes: number) =>
  Array.from({ length: routes }, (_, i) => ({
    x: 18 - TILE_WIDTH / 2 + (i % DOTS_IN_ROW) * DOT_STEP,
    y: TILE_HEIGHT / 2 - 17 - Math.floor(i / DOTS_IN_ROW) * DOT_STEP
  }));
export type StackModule = (typeof modules)[number];
export const moduleByName = Object.fromEntries(modules.map((module) => [module.name, module]));
export const tableUsers = schema.nodes.map((_, i) =>
  schema.use.filter(([, , tables]) => (tables as readonly number[]).includes(i)).map(([name]) => name)
);
export const tableRects = schema.nodes.map((_, i) => zoomedNodeRect(i));

export interface StackCamera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** How much wider than high it is drawn. */
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}
export type ProjectStack = (x: number, y: number, z: number) => [number, number];
export type StackHit =
  | { readonly kind: 'api' | 'module'; readonly module: StackModule }
  | { readonly kind: 'table'; readonly index: number };
export interface ModuleFocus {
  readonly module: StackModule;
  readonly progress: number;
  /** Its routes were pointed at, and not its key. */
  readonly api: boolean;
}

export const stackMatrix = (camera: StackCamera) =>
  new DOMMatrix()
    .translate(WINDOW_CX, WINDOW_CY)
    .translate(camera.x, camera.y)
    .scale(camera.scale, camera.scale, 1)
    .rotateAxisAngle(1, 0, 0, camera.pitch)
    .rotateAxisAngle(0, 1, 0, camera.yaw)
    .rotateAxisAngle(0, 0, 1, camera.roll)
    .translate(-camera.targetX, -camera.targetY, -camera.targetZ);

/** The same camera for the graphics card, which draws the boards and what lies on them. */
export const stackView = (geometry: StageGeometry, matrix: DOMMatrix) =>
  buildView(
    geometry,
    matrix,
    PERSPECTIVE_DISTANCE,
    [WINDOW_CX, PERSPECTIVE_WINDOW_Y],
    [STAGE_CENTER_X, PERSPECTIVE_STAGE_Y]
  );

export function makeStackProjection(matrix: DOMMatrix): ProjectStack {
  const { m11, m12, m13, m21, m22, m23, m31, m32, m33, m41, m42, m43 } = matrix;
  return (x, y, z) => {
    const px = m11 * x + m21 * y + m31 * z + m41;
    const py = m12 * x + m22 * y + m32 * z + m42;
    const pz = m13 * x + m23 * y + m33 * z + m43;
    const perspective = PERSPECTIVE_DISTANCE / (PERSPECTIVE_DISTANCE - pz);
    return [
      STAGE_CENTER_X + (px - WINDOW_CX) * perspective,
      PERSPECTIVE_STAGE_Y + (py - PERSPECTIVE_WINDOW_Y) * perspective
    ];
  };
}

export function moduleHasApi(module: StackModule) {
  return module.routes > 0 || module.name === 'realtime';
}

export function containsQuad(corners: ReadonlyArray<readonly [number, number]>, point: Point) {
  let side = 0;
  for (let i = 0; i < corners.length; i++) {
    const [ax, ay] = corners[i];
    const [bx, by] = corners[(i + 1) % corners.length];
    const direction = Math.sign((bx - ax) * (point.y - ay) - (by - ay) * (point.x - ax));
    if (direction === 0) continue;
    if (side !== 0 && side !== direction) return false;
    side = direction;
  }
  return true;
}

export function quadCorners(project: ProjectStack, x: number, y: number, width: number, height: number, depth: number) {
  return [
    project(x, y, depth),
    project(x + width, y, depth),
    project(x + width, y + height, depth),
    project(x, y + height, depth)
  ] as const;
}

export function findStackHit(
  project: ProjectStack,
  point: Point,
  moduleDepth: number,
  apiDepth: number,
  /** How much of the API sheet is drawn, left to right: 0 before it comes in. */
  apiReveal: number
): StackHit | null {
  const hitsModule = (module: StackModule, depth: number) =>
    containsQuad(
      quadCorners(
        project,
        module.centerX - TILE_WIDTH / 2,
        module.centerY - TILE_HEIGHT / 2,
        TILE_WIDTH,
        TILE_HEIGHT,
        depth
      ),
      point
    );
  const apiWidth = WINDOW_WIDTH * apiReveal;
  const api =
    apiWidth > 0 &&
    modules.find(
      (module) => moduleHasApi(module) && module.centerX + TILE_WIDTH / 2 <= apiWidth && hitsModule(module, apiDepth)
    );
  if (api) return { kind: 'api', module: api };
  // Empty parts of a nearer sheet occlude hits on the sheet below, once that sheet is there.
  if (apiWidth > 0 && containsQuad(quadCorners(project, 0, 0, apiWidth, WINDOW_HEIGHT, apiDepth), point)) return null;
  const module = modules.find((module) => hitsModule(module, moduleDepth));
  if (module) return { kind: 'module', module };
  if (containsQuad(quadCorners(project, 0, 0, WINDOW_WIDTH, WINDOW_HEIGHT, moduleDepth), point)) return null;
  const index = tableRects.findIndex((rect) => containsQuad(quadCorners(project, ...rect, 0), point));
  return index === -1 ? null : { kind: 'table', index };
}

/** Whether any of these corners is seen under the board of the routes, of which so much is drawn, left to right. */
export function underBoard(
  project: ProjectStack,
  corners: readonly (readonly [number, number])[],
  reveal: number,
  depth: number
) {
  const board = quadCorners(project, 0, 0, WINDOW_WIDTH * reveal, WINDOW_HEIGHT, depth);
  return corners.some(([x, y]) => containsQuad(board, { x, y }));
}

/** Whether a point of the stage is somewhere on the standing block of sheets. */
export const inBlock = (project: ReturnType<typeof makeStackProjection>, { x, y }: Point, height: number) => {
  const corners = [0, height].flatMap((depth) =>
    [0, WINDOW_WIDTH].flatMap((left) => [0, WINDOW_HEIGHT].map((top) => project(left, top, depth)))
  );
  const [across, down] = [0, 1].map((axis) => corners.map((corner) => corner[axis]));
  return x > Math.min(...across) && x < Math.max(...across) && y > Math.min(...down) && y < Math.max(...down);
};
