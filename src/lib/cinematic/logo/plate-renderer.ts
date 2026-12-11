import { clamp, easeInOutCubic, segmentProgress } from '../easing';
import { MAX_CANVAS_DPR, STAGE_HEIGHT, STAGE_WIDTH } from '../stage';
import type { ProjectFrame, StageGeometry } from '../types';
import {
  LOGO_CENTER_FONT,
  LOGO_CENTER_FONT_SIZE,
  LOGO_CENTER_TEXT,
  LOGO_PLATE_MIN,
  LOGO_PLATE_SIZE,
  LOGO_PLATES,
  LOGO_ROW_HEIGHT,
  LOGO_SCALE,
  LOGO_WORD_FONT,
  type LogoLayout,
  logoPlateAlpha,
  logoRasterFont
} from './plate-layout';
import {
  advanceLogoProximity,
  createLogoProjection,
  logoCenterTransform,
  logoHandoff,
  logoPerspectiveShade,
  logoPlateTransform,
  type LogoProjection,
  type LogoProximity
} from './projection';

// Raster plates receive extra sampling headroom even when fitting below a CSS pixel per stage unit.
const RASTER_OVERSAMPLE = 1.1;
const RASTER_ROW_TOP_OFFSET = 0.92;
// The mask softens the lower words where the large title overlaps.
const TITLE_TOP = 643;
const MASK_START = TITLE_TOP - 40;
const MASK_END = TITLE_TOP + 60;
const MASK_WIDTH = 960;
const MASK_HEIGHT = 400;
const MASK_STRENGTH = 0.86;
const MASK_RELEASE = 0.3;
// During hand-off, rows detach top to bottom, then glyphs fall from left to right.
const FIRST_ROW_FALL = 0.1;
const ROW_FALL_SPAN = 0.5;
const GLYPH_STAGGER = 0.06;
const GLYPH_DURATION = 0.2;
const FALL_DISTANCE = 220;
// The center has its own shorter fall and a proximity-dependent tracking and glow.
const CENTER_FALL_START = 0.04;
const CENTER_FALL_END = 0.3;
const CENTER_COLOR = '#f59e0b';
const CENTER_BASELINE = LOGO_CENTER_FONT_SIZE * 0.27;
const CENTER_TRACKING_GAIN = 5;
const GLOW_THRESHOLD = 0.01;
const GLOW_BLUR = 9;
const GLOW_ALPHA = 0.55;

const PLATE_ALPHA = LOGO_PLATES.map(logoPlateAlpha);
const PLATES_BACK_TO_FRONT = LOGO_PLATES.map(({ depth }, index) => ({ depth, index })).sort(
  (a, b) => a.depth - b.depth
);
const NEUTRAL_POINTER = { x: 0, y: 0 } as const;

export interface LogoRaster {
  readonly image: CanvasImageSource;
  readonly context: Pick<CanvasRenderingContext2D, 'font' | 'fillStyle' | 'fillText'>;
}

/** Allocate a fresh transparent raster. The caller owns disposal of replaced or cleared backing resources. */
export type CreateLogoRaster = (width: number, height: number) => LogoRaster;

export type LogoDrawContext = Pick<
  CanvasRenderingContext2D,
  | 'setTransform'
  | 'clearRect'
  | 'globalAlpha'
  | 'drawImage'
  | 'globalCompositeOperation'
  | 'createLinearGradient'
  | 'fillStyle'
  | 'fillRect'
  | 'font'
  | 'fillText'
  | 'shadowColor'
  | 'shadowBlur'
>;

type LogoRasterGeometry = Pick<StageGeometry, 'scale' | 'viewport'>;
type LogoFrame = Pick<ProjectFrame, 'screens' | 'intro' | 'pointer' | 'reducedMotion'> & {
  readonly geometry: LogoRasterGeometry;
};

interface RasterRow {
  readonly sourceY: number;
  readonly fallStart: number;
  readonly introOffset: number;
}

export interface PreparedLogoPlates {
  readonly layout: LogoLayout;
  readonly rasterScale: number;
  readonly width: number;
  readonly images: readonly CanvasImageSource[];
  readonly rows: readonly RasterRow[];
}

function backingScale(geometry: LogoRasterGeometry): number {
  return geometry.scale * Math.min(geometry.viewport.dpr, MAX_CANVAS_DPR);
}

export function createLogoPlateCache(createRaster: CreateLogoRaster) {
  let cached: PreparedLogoPlates | undefined;

  return {
    /** Call outside the frame when the layout or backing scale changes. */
    prepare(layout: LogoLayout, geometry: LogoRasterGeometry): PreparedLogoPlates {
      const rasterScale = LOGO_SCALE * Math.max(1, backingScale(geometry)) * RASTER_OVERSAMPLE;
      if (cached?.layout === layout && cached.rasterScale === rasterScale) return cached;

      const width = Math.ceil(LOGO_PLATE_SIZE * rasterScale);
      const font = logoRasterFont(rasterScale);
      const images = LOGO_PLATES.map((_, index) => {
        const { image, context } = createRaster(width, width);
        context.font = font;
        context.fillStyle = `rgba(255,255,255,${PLATE_ALPHA[index]})`;
        for (const word of layout.words) {
          if (word.plate === index) {
            context.fillText(
              word.text,
              (word.x - LOGO_PLATE_MIN) * rasterScale,
              (word.y - LOGO_PLATE_MIN) * rasterScale
            );
          }
        }
        return image;
      });
      const rows = layout.rows.map((y, row) => ({
        sourceY: Math.max(0, (y - LOGO_ROW_HEIGHT * RASTER_ROW_TOP_OFFSET - LOGO_PLATE_MIN) * rasterScale),
        fallStart: FIRST_ROW_FALL + (row / (layout.rows.length - 1)) * ROW_FALL_SPAN,
        introOffset: (row / layout.rows.length) * 0.6
      }));

      cached = { layout, rasterScale, width, images, rows };
      return cached;
    },
    clear() {
      cached = undefined;
    }
  };
}

function drawPlates(
  context: LogoDrawContext,
  plates: PreparedLogoPlates,
  projection: LogoProjection,
  scale: number,
  handoff: number,
  intro: number
): void {
  const rowHeight = LOGO_ROW_HEIGHT * plates.rasterScale;
  for (const { index, depth } of PLATES_BACK_TO_FRONT) {
    const { transform, shade } = logoPlateTransform(projection, depth, plates.rasterScale, scale);
    context.setTransform(...transform);
    const image = plates.images[index];
    for (const row of plates.rows) {
      if (handoff > 0 && handoff >= row.fallStart) continue;
      const alpha = clamp(intro * 1.6 - row.introOffset);
      if (alpha <= 0) continue;

      context.globalAlpha = shade * alpha;
      const y = row.sourceY;
      const width = plates.width;
      context.drawImage(image, 0, y, width, rowHeight, 0, y, width, rowHeight);
    }
  }
  context.globalAlpha = 1;
  context.setTransform(scale, 0, 0, scale, 0, 0);
}

function maskTitleOverlap(context: LogoDrawContext, handoff: number): void {
  context.globalCompositeOperation = 'destination-out';
  const gradient = context.createLinearGradient(0, MASK_START, 0, MASK_END);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  const strength = MASK_STRENGTH * (1 - segmentProgress(handoff, 0, MASK_RELEASE));
  gradient.addColorStop(1, `rgba(0,0,0,${strength.toFixed(3)})`);
  context.fillStyle = gradient;
  context.fillRect(0, MASK_START, MASK_WIDTH, MASK_HEIGHT);
  context.globalCompositeOperation = 'source-over';
}

function drawFallingGlyphs(
  context: LogoDrawContext,
  plates: PreparedLogoPlates,
  projection: LogoProjection,
  handoff: number
): void {
  context.font = LOGO_WORD_FONT;
  for (const glyph of plates.layout.glyphs) {
    const rowStart = plates.rows[glyph.row].fallStart;
    // Glyphs are sorted by row, so later rows are still on their plates.
    if (handoff < rowStart) break;

    const start = rowStart + ((glyph.x - LOGO_PLATE_MIN) / LOGO_PLATE_SIZE) * GLYPH_STAGGER;
    const fall = segmentProgress(handoff, start, start + GLYPH_DURATION);
    if (fall >= 1) continue;

    const plate = LOGO_PLATES[glyph.plate];
    const point = projection.project(glyph.x, glyph.y, plate.depth * projection.tilt);
    const alpha = PLATE_ALPHA[glyph.plate] * logoPerspectiveShade(point.perspective);
    context.fillStyle = `rgba(255,255,255,${(alpha * (1 - fall)).toFixed(3)})`;
    context.fillText(glyph.glyph, point.x, point.y + fall * fall * FALL_DISTANCE);
  }
}

function drawCenter(
  context: LogoDrawContext,
  layout: LogoLayout,
  projection: LogoProjection,
  scale: number,
  handoff: number,
  intro: number,
  proximity: number
): void {
  const fall = segmentProgress(handoff, CENTER_FALL_START, CENTER_FALL_END);
  if (fall >= 1) return;
  const [a, b, c, d, e, f] = logoCenterTransform(projection, proximity);
  const advances = layout.centerAdvances;
  const tracking = proximity * CENTER_TRACKING_GAIN;
  const width = advances.reduce((sum, value) => sum + value, 0) + tracking * (advances.length - 1);
  let x = -width / 2;

  context.font = LOGO_CENTER_FONT;
  context.globalAlpha = intro * (1 - fall);
  context.fillStyle = CENTER_COLOR;
  if (fall === 0) {
    context.setTransform(scale * a, scale * b, scale * c, scale * d, scale * e, scale * f);
    if (proximity > GLOW_THRESHOLD) {
      context.shadowColor = `rgba(245,158,11,${(GLOW_ALPHA * proximity).toFixed(3)})`;
      context.shadowBlur = GLOW_BLUR * proximity * scale;
    }
  }

  for (let i = 0; i < LOGO_CENTER_TEXT.length; i++) {
    if (fall === 0) {
      context.fillText(LOGO_CENTER_TEXT[i], x, CENTER_BASELINE);
    } else {
      const stageX = e + a * x + c * CENTER_BASELINE;
      const stageY = f + b * x + d * CENTER_BASELINE;
      context.fillText(LOGO_CENTER_TEXT[i], stageX, stageY + fall * fall * FALL_DISTANCE);
    }
    x += advances[i] + tracking;
  }
  if (fall === 0) {
    context.shadowBlur = 0;
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }
  context.globalAlpha = 1;
}

/**
 * Draw first on the stage-local mark canvas. Its CSS stage handles the viewport offsets.
 * Use the returned proximity on the next frame and keep ticking while it reports movement.
 */
export function drawLogo(
  context: LogoDrawContext,
  frame: LogoFrame,
  plates: PreparedLogoPlates,
  previousProximity = 0
): LogoProximity {
  const scale = backingScale(frame.geometry);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  const { reducedMotion, pointer } = frame;
  const handoff = logoHandoff(frame.screens, reducedMotion);
  if (handoff >= 1) {
    context.globalAlpha = 1;
    return { value: reducedMotion ? 0 : previousProximity, moving: false };
  }

  // Drop residual pointer motion on the first reduced-motion frame.
  const projection = createLogoProjection(handoff, reducedMotion ? NEUTRAL_POINTER : pointer.smoothed);
  const intro = easeInOutCubic(frame.intro);
  drawPlates(context, plates, projection, scale, handoff, intro);
  if (handoff < MASK_RELEASE) maskTitleOverlap(context, handoff);
  if (handoff > 0) drawFallingGlyphs(context, plates, projection, handoff);

  const proximity = reducedMotion
    ? { value: 0, moving: false }
    : advanceLogoProximity(projection, previousProximity, handoff === 0 ? pointer.stage : null);
  drawCenter(context, plates.layout, projection, scale, handoff, intro, proximity.value);
  return proximity;
}
