import type { Point, StageClientRect, StageGeometry, Viewport } from './types';

// The prototype lays out both stages in this coordinate space.
export const STAGE_WIDTH = 1440;
export const STAGE_HEIGHT = 900;
// The app caps canvas density even on high-DPI devices.
export const MAX_CANVAS_DPR = 2;
// On a window wider than the stage, what belongs at the edges moves out to the window's own, up to this far; past
// it, on the widest screens, the two sides would no longer read as one picture.
const MAX_BLEED = 330;
// The build grows into the same room, and stops short of the top and foot of the stage.
const FULL_GROWTH = 0.2;
const GROWN_AT = 180;

function validExtent(extent: number): number {
  return Number.isFinite(extent) && extent > 0 ? extent : 0;
}

/** Supply visible client dimensions in CSS pixels. Missing dimensions represent an unmeasured stage. */
export function createViewport(width: number, height: number, devicePixelRatio = 1): Viewport {
  return {
    width: validExtent(width),
    height: validExtent(height),
    dpr: devicePixelRatio > 0 ? Math.min(devicePixelRatio, MAX_CANVAS_DPR) : 1
  };
}

export function fitStage(viewport: Viewport): StageGeometry {
  const { width, height } = viewport;
  const scale = Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT);
  const offsetX = (width - STAGE_WIDTH * scale) / 2;
  const offsetY = (height - STAGE_HEIGHT * scale) / 2;
  // The canvas retains the fit's precision, while the DOM transform rounds before hit testing.
  const x = offsetX.toFixed(1);
  const y = offsetY.toFixed(1);
  const bleed = scale > 0 ? Math.min(MAX_BLEED, offsetX / scale) : 0;
  const zoom = scale.toFixed(4);

  return {
    viewport,
    baseWidth: STAGE_WIDTH,
    baseHeight: STAGE_HEIGHT,
    scale,
    offsetX,
    offsetY,
    bleed,
    grow: 1 + FULL_GROWTH * Math.min(1, bleed / GROWN_AT),
    transform: `translate(${x}px,${y}px) scale(${zoom})`,
    clientRect: { left: +x, top: +y, width: STAGE_WIDTH * +zoom, height: STAGE_HEIGHT * +zoom }
  };
}

/** Pass a cached measured rect for the exact browser box after layout or other transforms. */
export function clientToStage(geometry: StageGeometry, point: Point, rect = geometry.clientRect): Point {
  return {
    x: rect.width > 0 ? ((point.x - rect.left) / rect.width) * geometry.baseWidth : geometry.baseWidth / 2,
    y: rect.height > 0 ? ((point.y - rect.top) / rect.height) * geometry.baseHeight : geometry.baseHeight / 2
  };
}

/** A stage point in the coordinates of what is drawn `grow` times larger about the stage's centre. */
export function intoGrown({ x, y }: Point, grow: number): Point {
  return {
    x: STAGE_WIDTH / 2 + (x - STAGE_WIDTH / 2) / grow,
    y: STAGE_HEIGHT / 2 + (y - STAGE_HEIGHT / 2) / grow
  };
}

export function stageToClient(
  geometry: StageGeometry,
  point: Point,
  rect: StageClientRect = geometry.clientRect
): Point {
  return {
    x: rect.left + (point.x * rect.width) / geometry.baseWidth,
    y: rect.top + (point.y * rect.height) / geometry.baseHeight
  };
}
