import { segmentProgress } from '@/lib/cinematic/easing';
import { buildVoronoiEdges, type VoronoiEdge } from '@/lib/cinematic/geometry/voronoi';
import { createSeededRandom } from '@/lib/cinematic/random';
import type { Point } from '@/lib/cinematic/types';

// The streets behind the opening: the logo's own construction, a Voronoi network over a jittered grid.
const GRID = 96;
const JITTER = 70;
const STREET_SEED = 11;
// Streets within reach of the pointer bend towards it and brighten.
const BEND_RADIUS = 170;
const BEND_STRENGTH = 0.26;
const GLOW_RADIUS = 240;
const BASE_ALPHA = 0.055;
const GLOW_ALPHA = 0.12;

export function buildStreets(): VoronoiEdge[] {
  const random = createSeededRandom(STREET_SEED);
  const sites: Point[] = [];
  for (let gy = -5; gy < 15; gy++) {
    for (let gx = -8; gx < 24; gx++) {
      const x = gx * GRID + random() * JITTER;
      sites.push({ x, y: gy * GRID + random() * JITTER });
    }
  }
  return buildVoronoiEdges(sites);
}

/** Draw in stage coordinates; the caller has set the transform. `fade` dims them as the page moves on. */
export function paintStreets(
  context: CanvasRenderingContext2D,
  streets: readonly VoronoiEdge[],
  pointer: Point | null,
  fade: number
) {
  // Faded out, there is nothing to draw.
  if (fade <= 0) return;
  const bend = (point: Point): Point => {
    if (!pointer) return point;
    const dx = pointer.x - point.x;
    const dy = pointer.y - point.y;
    const weight = Math.exp(-(dx * dx + dy * dy) / (2 * BEND_RADIUS * BEND_RADIUS)) * BEND_STRENGTH;
    return { x: point.x + dx * weight, y: point.y + dy * weight };
  };
  context.lineWidth = 1;
  context.strokeStyle = `rgba(255,255,255,${(BASE_ALPHA * fade).toFixed(3)})`;
  context.beginPath();
  const near: [Point, Point, number][] = [];
  for (const street of streets) {
    const a = bend(street.start);
    const b = bend(street.end);
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    if (pointer) {
      const mx = (a.x + b.x) / 2 - pointer.x;
      const my = (a.y + b.y) / 2 - pointer.y;
      const distance = mx * mx + my * my;
      if (distance < GLOW_RADIUS * GLOW_RADIUS) near.push([a, b, 1 - Math.sqrt(distance) / GLOW_RADIUS]);
    }
  }
  context.stroke();
  for (const [a, b, weight] of near) {
    context.strokeStyle = `rgba(255,255,255,${(GLOW_ALPHA * weight * fade).toFixed(3)})`;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
  }
}

/** The streets fade as the hand-off starts and leave before the features arrive. */
export const streetsFade = (handoff: number, screens: number) =>
  (1 - handoff * 0.6) * (1 - segmentProgress(screens, 2.0, 2.45));
