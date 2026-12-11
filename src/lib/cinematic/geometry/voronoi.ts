import type { Point } from '../types';

type SitePair = readonly [number, number];
type TriangleSites = readonly [number, number, number];

interface Triangle {
  readonly sites: TriangleSites;
  readonly center: Point;
  readonly radiusSquared: number;
}

export interface VoronoiEdge {
  readonly start: Point;
  readonly end: Point;
  readonly sites: SitePair;
}

// The enclosing triangle covers the street grid in the prototype's stage coordinates.
const SUPER_TRIANGLE: readonly Point[] = [
  { x: -1e4, y: -1e4 },
  { x: 1e4, y: -1e4 },
  { x: 0, y: 1e4 }
];

function circumcircle(sites: TriangleSites, points: readonly Point[]): Triangle | undefined {
  const [ai, bi, ci] = sites;
  const a = points[ai];
  const b = points[bi];
  const c = points[ci];
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (d === 0) return;

  const aa = a.x * a.x + a.y * a.y;
  const bb = b.x * b.x + b.y * b.y;
  const cc = c.x * c.x + c.y * c.y;
  const x = (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d;
  const y = (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d;
  const radiusSquared = (a.x - x) ** 2 + (a.y - y) ** 2;
  if (Number.isFinite(radiusSquared)) return { sites, center: { x, y }, radiusSquared };
}

function triangleEdges([a, b, c]: TriangleSites): readonly SitePair[] {
  return [
    [a, b],
    [b, c],
    [c, a]
  ];
}

/** Finite dual edges of the stage's Delaunay triangulation, in street draw order. */
export function buildVoronoiEdges(sites: readonly Point[]): VoronoiEdge[] {
  const count = sites.length;
  const points = sites.concat(SUPER_TRIANGLE);
  const edgeKey = ([a, b]: SitePair) => Math.min(a, b) * points.length + Math.max(a, b);
  const enclosing = circumcircle([count, count + 1, count + 2], points);
  if (!enclosing) return [];

  let triangles = [enclosing];
  const inserted = new Set<string>();
  for (let i = 0; i < count; i++) {
    const { x, y } = sites[i];
    const key = x + ',' + y;
    if (!Number.isFinite(x) || !Number.isFinite(y) || inserted.has(key)) continue;
    inserted.add(key);

    const kept: Triangle[] = [];
    const border = new Map<number, SitePair | null>();
    // Bowyer–Watson removes triangles whose open circumcircle contains the new site.
    for (const triangle of triangles) {
      const distanceSquared = (x - triangle.center.x) ** 2 + (y - triangle.center.y) ** 2;
      if (distanceSquared >= triangle.radiusSquared) {
        kept.push(triangle);
        continue;
      }
      for (const edge of triangleEdges(triangle.sites)) {
        const key = edgeKey(edge);
        border.set(key, border.has(key) ? null : edge);
      }
    }
    // Insertion order and the direction of the cavity's first edge determine later draw order.
    for (const edge of border.values()) {
      if (!edge) continue;
      const triangle = circumcircle([edge[0], edge[1], i], points);
      if (triangle) kept.push(triangle);
    }
    triangles = kept;
  }

  const seen = new Map<number, Point>();
  const edges: VoronoiEdge[] = [];
  for (const triangle of triangles) {
    if (triangle.sites.some((index) => index >= count)) continue;
    for (const edge of triangleEdges(triangle.sites)) {
      const key = edgeKey(edge);
      const start = seen.get(key);
      if (start) {
        const [a, b] = edge;
        edges.push({ start, end: triangle.center, sites: a < b ? edge : [b, a] });
      } else {
        seen.set(key, triangle.center);
      }
    }
  }
  return edges;
}
