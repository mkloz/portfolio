import { clamp } from './easing';
import type { Point, StageClientRect, StageGeometry, Viewport } from './types';

// The prototype lays out both stages in this coordinate space.
export const STAGE_WIDTH = 1440;
export const STAGE_HEIGHT = 900;
// The app caps canvas density even on high-DPI devices.
export const MAX_CANVAS_DPR = 2;
// Scroll distance after the project pin starts, including the final hold.
export const PROJECT_SCROLL_SCREENS = 4.9;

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
  const zoom = scale.toFixed(4);

  return {
    viewport,
    baseWidth: STAGE_WIDTH,
    baseHeight: STAGE_HEIGHT,
    scale,
    offsetX,
    offsetY,
    transform: `translate(${x}px,${y}px) scale(${zoom})`,
    clientRect: { left: +x, top: +y, width: STAGE_WIDTH * +zoom, height: STAGE_HEIGHT * +zoom }
  };
}

/** The overlay's own scrollbar can make its stage narrower than the home stage. */
export function fitProjectStage(viewport: Viewport, projectClientWidth: number): StageGeometry {
  return fitStage({ ...viewport, width: validExtent(projectClientWidth) || viewport.width });
}

/** Pass a cached measured rect for the exact browser box after layout or other transforms. */
export function clientToStage(geometry: StageGeometry, point: Point, rect = geometry.clientRect): Point {
  return {
    x: rect.width > 0 ? ((point.x - rect.left) / rect.width) * geometry.baseWidth : geometry.baseWidth / 2,
    y: rect.height > 0 ? ((point.y - rect.top) / rect.height) * geometry.baseHeight : geometry.baseHeight / 2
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

export function projectContentHeight(viewportHeight: number): number {
  // The reference assigns an integer CSS height before measuring the scroll range.
  return Math.round(validExtent(viewportHeight) * (1 + PROJECT_SCROLL_SCREENS));
}

export function projectScrollProgress(scrollTop: number, contentHeight: number, viewportHeight: number): number {
  return clamp(scrollTop / Math.max(1, contentHeight - viewportHeight));
}

export function projectScrollScreens(progress: number): number {
  return clamp(progress) * PROJECT_SCROLL_SCREENS;
}
