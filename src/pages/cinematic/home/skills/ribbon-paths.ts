import { skillGroups } from '@/data/cinematic/home-skills';
import { clamp, easeOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { Point } from '@/lib/cinematic/types';

export const RIBBON_WIDTH = 46;
const LANE_Y = [130, 300, 470, 640, 800];
const LANE_CROSSING_WIDTH = 620;
const SAMPLE_SPACING = 6;
const POINTER_RADIUS = 260;
const POINTER_GAIN = 0.6;
const POINTER_FALLOFF = 75;
const POINTER_SPREAD = 110;

// Back to front. Crossing lanes give the flat weave its shape and keep the type upright.
const ribbonRoutes = [
  { group: 1, fromRight: false, start: 1, crossings: [[0, 420]], phase: 0.4 },
  {
    group: 2,
    fromRight: true,
    start: 3,
    crossings: [
      [2, 300],
      [1, 900]
    ],
    phase: 2.1
  },
  {
    group: 4,
    fromRight: false,
    start: 2,
    crossings: [
      [3, 300],
      [4, 1150]
    ],
    phase: 3.7
  },
  { group: 3, fromRight: true, start: 4, crossings: [[3, 1150]], phase: 5.2 },
  {
    group: 0,
    fromRight: false,
    start: 0,
    crossings: [
      [1, 420],
      [2, 900]
    ],
    phase: 1.3
  }
] as const;

export const CORE_RIBBON = ribbonRoutes.findIndex(({ group }) => group === 0);
export const ribbonForGroup = (group: number) => ribbonRoutes.findIndex((ribbon) => ribbon.group === group);

interface RibbonGlyph {
  readonly middle: number;
  readonly char: string;
  readonly isTag: boolean;
  readonly advance: number;
}
export interface RibbonSurface {
  readonly start: number;
  readonly end: number;
  readonly width: number;
  readonly grey: number;
  readonly dark: boolean;
  readonly textAlpha: number;
}
export interface Ribbon {
  readonly group: number;
  readonly fromRight: boolean;
  readonly width: number;
  readonly phase: number;
  readonly direction: number;
  readonly fallDelay: number;
  readonly fallDrift: number;
  readonly baseX: Float32Array;
  readonly baseY: Float32Array;
  readonly baseArc: readonly number[];
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly arc: Float32Array;
  readonly text: readonly { char: string; isTag: boolean }[];
  readonly glyphs: RibbonGlyph[];
  readonly tags: number[];
  length: number;
  light: number;
  textOffset: number;
  period: number;
  surface: RibbonSurface | null;
}
export interface PathSample {
  x: number;
  y: number;
  angle: number;
}

function controlPoints(route: (typeof ribbonRoutes)[number]): Point[] {
  const points: Point[] = [];
  for (let x = -460; x <= 1900; x += 40) {
    let lane = route.start as number;
    let y = LANE_Y[lane];
    for (const [next, at] of route.crossings) {
      y += (LANE_Y[next] - LANE_Y[lane]) * smoothstep(clamp((x - at) / LANE_CROSSING_WIDTH + 0.5));
      lane = next;
    }
    points.push({ x, y: y + 9 * Math.sin((x / 760) * 6.2832 + route.phase) });
  }
  return points;
}

function resamplePath(points: readonly Point[]) {
  const raw: Point[] = [];
  const last = points.length - 1;
  for (let i = 0; i < last; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(last, i + 2)];
    for (let k = 0; k < 28; k++) {
      const u = k / 28;
      const u2 = u * u;
      const u3 = u2 * u;
      const interpolate = (key: keyof Point) =>
        0.5 *
        (2 * b[key] +
          (-a[key] + c[key]) * u +
          (2 * a[key] - 5 * b[key] + 4 * c[key] - d[key]) * u2 +
          (-a[key] + 3 * b[key] - 3 * c[key] + d[key]) * u3);
      raw.push({ x: interpolate('x'), y: interpolate('y') });
    }
  }
  raw.push(points[last]);
  const arc = [0];
  for (let i = 1; i < raw.length; i++) {
    arc.push(arc[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  }
  const x: number[] = [];
  const y: number[] = [];
  let i = 0;
  for (let q = 0; q <= arc[arc.length - 1]; q += SAMPLE_SPACING) {
    while (i < arc.length - 2 && arc[i + 1] < q) i++;
    const f = (q - arc[i]) / (arc[i + 1] - arc[i] || 1);
    x.push(lerp(raw[i].x, raw[i + 1].x, f));
    y.push(lerp(raw[i].y, raw[i + 1].y, f));
  }
  return { baseX: Float32Array.from(x), baseY: Float32Array.from(y) };
}

export function createRibbons(): Ribbon[] {
  return ribbonRoutes.map((route, index) => {
    const { baseX, baseY } = resamplePath(controlPoints(route));
    const baseArc = [0];
    for (let i = 1; i < baseX.length; i++) {
      baseArc.push(baseArc[i - 1] + Math.hypot(baseX[i] - baseX[i - 1], baseY[i] - baseY[i - 1]));
    }
    const [name, technologies] = skillGroups[route.group];
    return {
      group: route.group,
      fromRight: route.fromRight,
      width: route.group === 0 ? RIBBON_WIDTH * 1.06 : RIBBON_WIDTH,
      phase: index * 1.7,
      direction: index % 2 ? -1 : 1,
      fallDelay: 0.04 * index,
      fallDrift: ((index % 3) - 1) * 70,
      baseX,
      baseY,
      baseArc,
      x: baseX.slice(),
      y: baseY.slice(),
      arc: new Float32Array(baseX.length),
      text: [
        ...Array.from(name.toUpperCase(), (char) => ({ char, isTag: true })),
        ...Array.from(`      ${technologies.join('   ·   ').toUpperCase()}      `, (char) => ({ char, isTag: false }))
      ],
      glyphs: [],
      tags: [],
      length: 1,
      light: route.group === 0 ? 1 : 0,
      textOffset: 0,
      period: 1,
      surface: null
    };
  });
}

function lowerSample(values: Float32Array, value: number) {
  let low = 0;
  let high = values.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (values[middle] < value) low = middle;
    else high = middle;
  }
  return low;
}

export function samplePath(ribbon: Ribbon, distance: number, out: PathSample) {
  const q = clamp(distance, 0, ribbon.arc[ribbon.arc.length - 1]);
  const low = lowerSample(ribbon.arc, q);
  const high = low + 1;
  const f = (q - ribbon.arc[low]) / (ribbon.arc[high] - ribbon.arc[low] || 1);
  const dx = ribbon.x[high] - ribbon.x[low];
  const dy = ribbon.y[high] - ribbon.y[low];
  out.x = ribbon.x[low] + dx * f;
  out.y = ribbon.y[low] + dy * f;
  out.angle = Math.atan2(dy, dx);
  return out;
}

function interpolateAtX(ribbon: Ribbon, x: number, values: Float32Array) {
  const px = ribbon.x;
  const last = px.length - 1;
  if (x <= px[0]) return values[0];
  if (x >= px[last]) return values[last];
  const low = lowerSample(px, x);
  const f = (x - px[low]) / (px[low + 1] - px[low] || 1);
  return lerp(values[low], values[low + 1], f);
}

export const ribbonYAtX = (ribbon: Ribbon, x: number) => interpolateAtX(ribbon, x, ribbon.y);
export const ribbonArcAtX = (ribbon: Ribbon, x: number) => interpolateAtX(ribbon, x, ribbon.arc);

export function ribbonEntrance(t: number, index: number) {
  // The prototype's eo: an ease-out cubic.
  return easeOutCubic(segmentProgress(t, K.thIn[0] + index * 0.13, K.thIn[0] + 1 + index * 0.13));
}

export function poseRibbon(ribbon: Ribbon, t: number, now: number, reducedMotion: boolean) {
  const fall = segmentProgress(t, K.fall[0] + ribbon.fallDelay, K.fall[1] + ribbon.fallDelay) ** 2;
  for (let i = 0; i < ribbon.x.length; i++) {
    let x = ribbon.baseX[i];
    let y = ribbon.baseY[i];
    if (!reducedMotion) {
      y += Math.sin(i * 0.03 + now * 0.0009 + ribbon.phase) * 4;
      x += Math.cos(i * 0.025 + now * 0.0007 + ribbon.phase) * 2;
    }
    if (fall > 0) {
      y += fall * (980 + 200 * Math.sin(i * 0.02 + ribbon.phase));
      x += fall * ribbon.fallDrift;
    }
    ribbon.x[i] = x;
    ribbon.y[i] = y;
  }
}

export function straightenRibbon(ribbon: Ribbon, y: number, amount: number) {
  const length = ribbon.baseArc[ribbon.baseArc.length - 1];
  for (let i = 0; i < ribbon.x.length; i++) {
    const straightX = lerp(-460, 1900, ribbon.baseArc[i] / length);
    ribbon.x[i] = lerp(ribbon.x[i], straightX, amount);
    ribbon.y[i] = lerp(ribbon.y[i], y, amount);
  }
}

export function measureRibbon(ribbon: Ribbon, pointer: Point, pull: number) {
  let nearest = -1;
  let amplitude = 0;
  let ux = 0;
  let uy = 0;
  if (pull > 0.01) {
    let closest = 1e12;
    for (let i = 0; i < ribbon.x.length; i += 2) {
      const dx = ribbon.x[i] - pointer.x;
      const dy = ribbon.y[i] - pointer.y;
      const dist = dx * dx + dy * dy;
      if (dist < closest) {
        closest = dist;
        nearest = i;
      }
    }
    const distance = Math.sqrt(closest);
    if (distance < POINTER_RADIUS && distance > 0.5) {
      amplitude = POINTER_GAIN * distance * Math.exp((-distance * distance) / (2 * POINTER_FALLOFF ** 2)) * pull;
      ux = (pointer.x - ribbon.x[nearest]) / distance;
      uy = (pointer.y - ribbon.y[nearest]) / distance;
    }
  }
  let length = 0;
  for (let i = 0; i < ribbon.x.length; i++) {
    let x = ribbon.x[i];
    let y = ribbon.y[i];
    if (amplitude > 0.05) {
      const offset = (i - nearest) * SAMPLE_SPACING;
      if (offset > -3 * POINTER_SPREAD && offset < 3 * POINTER_SPREAD) {
        const bump = amplitude * Math.exp((-offset * offset) / (2 * POINTER_SPREAD ** 2));
        x += ux * bump;
        y += uy * bump;
        ribbon.x[i] = x;
        ribbon.y[i] = y;
      }
    }
    if (i) length += Math.hypot(x - ribbon.x[i - 1], y - ribbon.y[i - 1]);
    ribbon.arc[i] = length;
  }
  ribbon.length = length;
}

export function hitRibbon(ribbons: readonly Ribbon[], order: readonly number[], t: number, x: number, y: number) {
  for (let layer = order.length - 1; layer >= 0; layer--) {
    const index = order[layer];
    const ribbon = ribbons[index];
    const reach = ribbonEntrance(t, index) * (ribbon.length + 20);
    const start = ribbon.fromRight ? Math.max(0, ribbon.length - reach) : 0;
    const end = ribbon.fromRight ? ribbon.length : Math.min(ribbon.length, reach);
    if (end - start < 20) continue;
    const radius = (ribbon.width / 2 + 22) ** 2;
    for (let i = 0; i < ribbon.x.length; i += 2) {
      if (ribbon.arc[i] < start || ribbon.arc[i] > end) continue;
      const dx = ribbon.x[i] - x;
      const dy = ribbon.y[i] - y;
      if (dx * dx + dy * dy < radius) return index;
    }
  }
  return -1;
}
