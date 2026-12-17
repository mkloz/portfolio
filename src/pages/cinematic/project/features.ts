import { clamp, easeInOutCubic, lerp } from '@/lib/cinematic/easing';
import {
  fitPolygonText,
  getPolygonTextRoom,
  measurePolygonText,
  POLYGON_TEXT_MEASUREMENT_SIZE,
  type PolygonTextFit,
  type PolygonTextOption
} from '@/lib/cinematic/geometry/polygon-text';
import {
  findPowerCellJunctions,
  findPowerCellNeighbors,
  getPowerCell,
  getPowerCells,
  growPowerCellWeight,
  polygonCentroid
} from '@/lib/cinematic/geometry/power-diagram';
import type { Bounds } from '@/lib/cinematic/geometry/types';
import { createSeededRandom } from '@/lib/cinematic/random';
import type { Point } from '@/lib/cinematic/types';

// The second screen of section 2: one cell holds the feature count and new cells grow from it until
// every feature has its own, the newest lit so the eye finds it. The pointer is a cell too, and the cells touching
// it light up.
const FEATURE_SEED = 5;
const RELAXATION_STEPS = 80;
const MIDDLE = { x: 720, y: 450 } as const;
// Features go round the middle by angle, so related ones sit together; the horizontal axis is squeezed.
const ANGLE_SQUEEZE = 0.62;
const YOU_FOLLOW = 12;
const LIGHT_FOLLOW = 8;
/** How fast the newest feature's light moves on to the next one. */
const FRESH_FOLLOW = 7;
/** Findafew's teal, as red, green and blue. */
const TEAL = '20,184,166';
const TEXT_FONT = "'Cinematic DM Sans', sans-serif";
const COUNT_FONT = "'Cinematic Anton', sans-serif";

interface Drift {
  readonly amplitude: number;
  readonly rateX: number;
  readonly rateY: number;
  readonly phaseX: number;
  readonly phaseY: number;
}

export interface FeatureCells {
  readonly seeds: readonly Point[];
  readonly drift: readonly Drift[];
  /** For each seed after the count's, the feature it carries. */
  readonly featureOf: readonly number[];
  readonly labels: readonly string[];
  readonly options: readonly PolygonTextOption[][];
  readonly fits: (PolygonTextFit | undefined)[];
  readonly light: Float32Array;
  /** How lit each feature is as the newest one, 0 to 1. */
  readonly fresh: Float32Array;
  you: Point | null;
}

export function buildFeatureCells(labels: readonly string[], measure: (text: string) => number): FeatureCells {
  const random = createSeededRandom(FEATURE_SEED);
  const count = labels.length + 1;
  const box: Bounds = { minX: 0, minY: 0, maxX: 1440, maxY: 900 };
  let sites: Point[] = [{ ...MIDDLE }];
  for (let i = 1; i < count; i++) sites.push({ x: 80 + random() * 1280, y: 80 + random() * 740 });
  // Spread the seeds evenly by moving each to the middle of its cell.
  for (let step = 0; step < RELAXATION_STEPS; step++) {
    const previous = sites;
    sites = previous.map((site, index) => {
      const cell = getPowerCell(index, previous, box);
      return (cell.length && polygonCentroid(cell)) || site;
    });
  }
  // The count lives in the cell nearest the middle; the others arrive from the middle outwards.
  let center = 0;
  let best = Infinity;
  sites.forEach((site, index) => {
    const distance = Math.hypot(site.x - MIDDLE.x, site.y - MIDDLE.y);
    if (distance < best) {
      best = distance;
      center = index;
    }
  });
  const countSeed = sites.splice(center, 1)[0];
  const angle = (p: Point) =>
    (Math.atan2(p.y - MIDDLE.y, (p.x - MIDDLE.x) * ANGLE_SQUEEZE) + Math.PI * 2.5) % (Math.PI * 2);
  sites.sort((a, b) => angle(a) - angle(b));
  const order = sites
    .map((_, index) => index)
    .sort(
      (a, b) =>
        Math.hypot(sites[a].x - MIDDLE.x, sites[a].y - MIDDLE.y) -
        Math.hypot(sites[b].x - MIDDLE.x, sites[b].y - MIDDLE.y)
    );
  const seeds = [countSeed, ...order.map((index) => sites[index])];
  // Each seed drifts on its own slow orbit, so the cells never quite hold still.
  const drift = seeds.map(() => {
    const amplitude = 10 + random() * 10;
    const rateX = 0.38 + random() * 0.3;
    const rateY = 0.31 + random() * 0.3;
    const phaseX = random() * 6.28;
    const phaseY = random() * 6.28;
    return { amplitude, rateX, rateY, phaseX, phaseY };
  });
  return {
    seeds,
    drift,
    featureOf: [-1, ...order],
    labels,
    options: labels.map((label) => measurePolygonText(label, measure)),
    fits: labels.map(() => undefined),
    light: new Float32Array(labels.length),
    fresh: new Float32Array(labels.length),
    you: null
  };
}

export const FEATURE_MEASURE_FONT = `400 ${POLYGON_TEXT_MEASUREMENT_SIZE}px ${TEXT_FONT}`;

/**
 * How far the features have grown, 0 to 1, from the scroll's progress through the growing segment.
 * Reduced motion still follows the scroll, but a whole cell at a time.
 */
export function featureGrowth(progress: number, features: number, reducedMotion: boolean) {
  const steps = features - 1;
  return reducedMotion ? Math.floor(progress * steps) / steps : progress;
}

/** How many cells are whole at a given growth, and how far the next one has grown. */
export function featureBirth(grow: number, features: number) {
  // A whole count can land a hair either side of its integer (7/15 * 15); round that away.
  const born = Math.round((1 + (features - 1) * grow) * 1e9) / 1e9;
  const whole = Math.floor(born);
  return { whole, fraction: born - whole };
}

/** Forget the last visit: no pointer cell, every name unlit. */
export function resetFeatureCells(cells: FeatureCells) {
  cells.you = null;
  cells.light.fill(0);
  cells.fresh.fill(0);
}

export interface FeatureFrame {
  readonly now: number;
  readonly dt: number;
  readonly reducedMotion: boolean;
  /** The visible window in stage coordinates. */
  readonly bounds: Bounds;
  /** 0 to 1: how many cells have been born, as a share of the features. */
  readonly grow: number;
  /** The pointer in stage coordinates, once the screen is fully in. */
  readonly pointer: Point | null;
  /** The stage scale, for hairline walls. */
  readonly scale: number;
}

/** How far a name's size may move in a frame and still count as following its drifting cell. */
const SIZE_DRIFT = 0.05;
/** Below this, a light or a highlight has reached its target. */
const SETTLED = 0.002;

/**
 * Paint the cells in stage coordinates; the caller sets the transform and alpha. True while something eases towards
 * where it is going (the pointer's cell, a light, a highlight, a name's size), not just drifting.
 */
export function paintFeatures(context: CanvasRenderingContext2D, cells: FeatureCells, frame: FeatureFrame): boolean {
  const { bounds, reducedMotion: rm, dt } = frame;
  let easing = false;
  const features = cells.labels.length;
  const { whole, fraction } = featureBirth(frame.grow, features);
  const time = rm ? 0 : frame.now / 1000;
  const at = (index: number): Point => {
    const seed = cells.seeds[index];
    const orbit = cells.drift[index];
    return {
      x:
        bounds.minX +
        ((seed.x + orbit.amplitude * Math.sin(time * orbit.rateX + orbit.phaseX)) / 1440) * (bounds.maxX - bounds.minX),
      y:
        bounds.minY +
        ((seed.y + orbit.amplitude * Math.cos(time * orbit.rateY + orbit.phaseY)) / 900) * (bounds.maxY - bounds.minY)
    };
  };

  const sites: Point[] = [];
  const seedOf: number[] = [];
  const weights: number[] = [];
  for (let i = 0; i <= Math.min(whole, features); i++) {
    sites.push(at(i));
    seedOf.push(i);
    weights.push(0);
  }
  if (whole < features && fraction > 0) {
    // The newcomer starts with a weight that leaves it no room, then grows to its full size.
    sites.push(at(whole + 1));
    seedOf.push(whole + 1);
    weights.push(growPowerCellWeight(sites, bounds, easeInOutCubic(fraction)));
  }

  if (frame.pointer) {
    const follow = rm ? 1 : 1 - Math.exp(-dt * YOU_FOLLOW);
    cells.you ??= { ...frame.pointer };
    cells.you = {
      x: cells.you.x + (frame.pointer.x - cells.you.x) * follow,
      y: cells.you.y + (frame.pointer.y - cells.you.y) * follow
    };
    if (Math.abs(frame.pointer.x - cells.you.x) + Math.abs(frame.pointer.y - cells.you.y) > 0.1) easing = true;
  } else cells.you = null;
  const youIndex = cells.you ? sites.length : -1;
  if (cells.you) {
    sites.push(cells.you);
    weights.push(0);
  }

  const polygons = getPowerCells(sites, bounds, weights);
  const near = youIndex >= 0 ? findPowerCellNeighbors(polygons, youIndex) : new Set<number>();

  // The newest feature is lit until the next one arrives; once all are in, none is.
  const newest = cells.featureOf[fraction > 0 ? whole + 1 : whole] ?? -1;
  const settling = rm ? 1 : Math.min(1, dt * FRESH_FOLLOW);
  for (let feature = 0; feature < features; feature++) {
    const target = frame.grow < 1 && feature === newest ? 1 : 0;
    cells.fresh[feature] += (target - cells.fresh[feature]) * settling;
    if (Math.abs(target - cells.fresh[feature]) > SETTLED) easing = true;
  }
  const freshOf = (index: number) => {
    const seed = seedOf[index];
    return seed > 0 ? cells.fresh[cells.featureOf[seed]] : 0;
  };

  // Walls, thin; where three meet, a small square, as in the logo.
  context.lineWidth = 1 / frame.scale;
  polygons.forEach((polygon, index) => {
    if (!polygon.length) return;
    context.beginPath();
    polygon.forEach((p, k) => (k ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y)));
    context.closePath();
    const fresh = index === youIndex ? 0 : freshOf(index);
    if (index === youIndex) {
      context.fillStyle = 'rgba(245,158,11,.06)';
      context.fill();
      context.strokeStyle = 'rgba(245,158,11,.55)';
    } else if (fresh > 0.01) {
      context.fillStyle = `rgba(${TEAL},${(0.12 * fresh).toFixed(3)})`;
      context.fill();
      context.strokeStyle = `rgba(${TEAL},${(0.17 + 0.6 * fresh).toFixed(3)})`;
    } else context.strokeStyle = 'rgba(255,255,255,.17)';
    context.stroke();
  });
  context.fillStyle = 'rgba(255,255,255,.55)';
  for (const junction of findPowerCellJunctions(polygons)) context.fillRect(junction.x - 1.5, junction.y - 1.5, 3, 3);

  // Names, each fitted to its cell, written in letter by letter as the cell is born.
  context.textBaseline = 'middle';
  const anyYou = youIndex >= 0;
  polygons.forEach((polygon, index) => {
    if (!polygon.length) return;
    const room = getPolygonTextRoom(polygon);
    if (!room) return;
    const { x: cx, y: cy } = room.center;
    // The pointer's own cell holds no name.
    if (index === youIndex) return;
    const seed = seedOf[index];
    const arrival = seed === whole + 1 ? easeInOutCubic(fraction) : 1;
    if (seed === 0) {
      context.textAlign = 'center';
      const size = Math.max(40, Math.min(92, room.height * 1.1, room.width * 0.9));
      context.fillStyle = `rgba(255,255,255,${arrival})`;
      context.font = `400 ${size.toFixed(1)}px ${COUNT_FONT}`;
      context.fillText(String(Math.min(features, whole)), cx, cy - size * 0.14);
      context.font = `400 18px ${TEXT_FONT}`;
      context.fillStyle = '#9a9a9a';
      context.fillText(whole === 1 ? 'feature' : 'features', cx, cy + size * 0.34 + 12);
      return;
    }
    const feature = cells.featureOf[seed];
    const fit = fitPolygonText(cells.options[feature], room, cells.fits[feature], dt, rm);
    if (!fit) return;
    if (Math.abs(fit.fontSize - (cells.fits[feature]?.fontSize ?? fit.fontSize)) > SIZE_DRIFT) easing = true;
    cells.fits[feature] = fit;
    const target = anyYou ? (near.has(index) ? 1 : 0) : 0.5;
    cells.light[feature] += (target - cells.light[feature]) * (rm ? 1 : Math.min(1, dt * LIGHT_FOLLOW));
    if (Math.abs(target - cells.light[feature]) > SETTLED) easing = true;
    const light = Math.max(cells.light[feature], cells.fresh[feature]);
    const size = fit.fontSize * (1 + 0.05 * Math.max(0, light - 0.5) * 2);
    const option = cells.options[feature][fit.optionIndex];
    const grey = Math.round(lerp(110, 255, light));
    const reveal = arrival * 1.25;
    context.font = `400 ${size.toFixed(1)}px ${TEXT_FONT}`;
    context.textAlign = 'left';
    const total = option.lines.reduce((sum, line) => sum + line.text.length, 0);
    let seen = 0;
    option.lines.forEach((line, lineIndex) => {
      const y = cy + (lineIndex - (option.lines.length - 1) / 2) * size * 1.18 + (1 - arrival) * 10;
      const x0 = cx - (line.width * size) / 2;
      // A line whose last letter is fully in is written whole: one call in place of one a letter, every frame.
      if (clamp(reveal * total - (seen + line.text.length - 1) * 0.9) >= 1) {
        context.fillStyle = `rgba(${grey},${grey},${grey},1.000)`;
        context.fillText(line.text, x0, y);
        seen += line.text.length;
        return;
      }
      for (let q = 0; q < line.text.length; q++) {
        const alpha = clamp(reveal * total - (seen + q) * 0.9);
        if (alpha <= 0) break;
        context.fillStyle = `rgba(${grey},${grey},${grey},${alpha.toFixed(3)})`;
        context.fillText(line.text[q], x0 + line.advances[q] * size, y);
      }
      seen += line.text.length;
    });
  });
  context.textAlign = 'start';
  context.textBaseline = 'alphabetic';
  return easing;
}
