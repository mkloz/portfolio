import { clamp, dampingFactor, lerp } from './easing';

export const HOME_SCENE_END = 16;
// One scroll unit is 1,000 CSS pixels along the pin, independent of viewport size.
export const HOME_SCROLL_UNIT = 1000;
export const HOME_SCROLL_END = 28.9;

// The logical timeline holds at the first value while the outer scene clock traverses this range.
export const HOME_WARP = [3.55, 3.85] as const;
const HOME_WARP_LENGTH = HOME_WARP[1] - HOME_WARP[0];
// The backend focus changes during the warp and therefore uses outer time.
export const HOME_OUTER_FOCUS = [3.56, 3.94] as const;

// The prototype's ribbon caption (K.cap [99, 99.1]) never runs under HOME_SCENE_END.
export const HOME_TIMELINE = {
  nameUp: [0.12, 0.55],
  bioOut: [0.06, 0.28],
  morph: [0.28, 1],
  photoOut: [0.66, 1.06],
  hudIn: [0.8, 1.05],
  tables: [0.9, 1.9],
  edges: [1.84, 2.1],
  zoom: [2.3, 2.72],
  tilt: [2.9, 3.2],
  mods: [3.1, 3.36],
  api: [3.3, 3.55],
  hlMatch: [3.6, 3.74],
  matchIn: [3.72, 3.96],
  match: [3.98, 4.42],
  matchOut: [4.42, 4.6],
  uiDrop: [4.6, 4.84],
  flat: [4.84, 5.12],
  bar: [4.98, 5.08],
  wires: [5, 5.4],
  texts: [5.42, 5.68],
  fills: [5.64, 5.88],
  btn: [5.78, 5.9],
  icons: [5.84, 5.98],
  cursor: [5.88, 6],
  click: [6, 6.1],
  shipIn: [6.12, 6.3],
  ship0: 6.3,
  panelOut: [7.42, 7.48],
  shipOut: [7.46, 7.62],
  url: [7.54, 7.64],
  live: 7.64,
  sweep: [7.66, 7.88],
  hudOut: [8.06, 8.28],
  toRow: [8.12, 8.76],
  workIn: [8.41, 8.86],
  list: [
    [8.95, 9.33],
    [9.41, 9.79],
    [9.87, 10.25],
    [10.33, 10.71],
    [10.79, 11.17]
  ],
  reelExit: [11.25, 11.95],
  reelOut: [11.62, 11.95],
  thIn: [11.86, 13.4],
  desc: [14.42, 15],
  fall: [14.02, 14.5],
  brk: [14.2, 14.38],
  gather: [14.24, 15],
  wm: [15.02, 15.42]
} as const;

export const HOME_ACTS = [
  ['Data', 1.02, 2.9],
  ['Backend', 2.9, 4.6],
  ['Interface', 4.6, 6.12],
  ['Ship', 6.12, 7.64],
  ['Live', 7.64, 8.18]
] as const;

export const HOME_REDUCED_KEYS = [
  0, 1.12, 2.2, 2.86, 3.6, 3.72, 3.86, 4.72, 6.34, 7.7, 8.06, 9.2, 9.67, 10.13, 10.59, 11.05, 11.51, 13.9, 15.95
] as const;
// The source accepts a key when outer time is at most one thousandth short of it.
const REDUCED_KEY_TOLERANCE = 0.001;

// Pairs of scroll units and outer scene time, in strictly ascending order.
export const HOME_SCROLL_MAP = [
  [0, 0],
  [1.3, 1],
  [3.7, 2.9],
  [4.7, 3.55],
  [6.8, 3.94],
  [7.8, 4.26],
  [10.2, 4.72],
  [10.7, 4.9],
  [13.1, 6.42],
  [15.3, 7.94],
  [16.1, 8.42],
  [17.2, 9.2],
  [20.04, 11.61],
  [21.2, 12.25],
  [24.1, 13.7],
  [25.3, 14.3],
  [28.3, 15.75],
  [HOME_SCROLL_END, HOME_SCENE_END]
] as const;

export function homeScrollUnits(scrollTop: number, pinTop: number): number {
  return clamp((scrollTop - pinTop) / HOME_SCROLL_UNIT, 0, HOME_SCROLL_END);
}

function mapHomeTimeline(value: number, from: 0 | 1, to: 0 | 1): number {
  if (value <= 0) return 0;
  for (let i = 1; i < HOME_SCROLL_MAP.length; i++) {
    const a = HOME_SCROLL_MAP[i - 1];
    const b = HOME_SCROLL_MAP[i];
    if (value === b[from]) return b[to];
    if (value < b[from]) return lerp(a[to], b[to], (value - a[from]) / (b[from] - a[from]));
  }
  return to === 1 ? HOME_SCENE_END : HOME_SCROLL_END;
}

export function homeScrollToScene(scrollUnits: number): number {
  return mapHomeTimeline(scrollUnits, 0, 1);
}

export function homeSceneToScroll(outerTime: number): number {
  return mapHomeTimeline(outerTime, 1, 0);
}

export function homeLogicalTime(outerTime: number): number {
  if (outerTime < HOME_WARP[0]) return outerTime;
  if (outerTime < HOME_WARP[1]) return HOME_WARP[0];
  return outerTime - HOME_WARP_LENGTH;
}

/** At the held logical time, choose the start of the outer interval. */
export function homeExternalTime(logicalTime: number): number {
  return logicalTime <= HOME_WARP[0] ? logicalTime : logicalTime + HOME_WARP_LENGTH;
}

export function snapReducedHome(outerTime: number): number {
  let snapped: number = HOME_REDUCED_KEYS[0];
  for (const key of HOME_REDUCED_KEYS) {
    if (key <= outerTime + REDUCED_KEY_TOLERANCE) snapped = key;
  }
  return snapped;
}

export interface HomeScrollState {
  readonly units: number;
  readonly velocity: number;
}

// The source spring is critically damped. Its speed cap lets large seeks play through the scene.
const HOME_SCROLL_FREQUENCY = 6;
const HOME_SCROLL_SPEED_MINIMUM = 1.2;
const HOME_SCROLL_SPEED_PER_UNIT = 1.6;
const HOME_SCROLL_REST_DISTANCE = 0.0004;
const HOME_SCROLL_REST_SPEED = 0.003;

export function advanceHomeScroll(
  { units, velocity }: HomeScrollState,
  targetUnits: number,
  dt: number,
  reducedMotion: boolean
): HomeScrollState {
  if (reducedMotion) return { units: targetUnits, velocity: 0 };

  const distance = targetUnits - units;
  const frequency = HOME_SCROLL_FREQUENCY;
  const maxSpeed = Math.max(HOME_SCROLL_SPEED_MINIMUM, Math.abs(distance) * HOME_SCROLL_SPEED_PER_UNIT);
  const speed = clamp(
    velocity + (frequency * frequency * distance - 2 * frequency * velocity) * dt,
    -maxSpeed,
    maxSpeed
  );

  if (Math.abs(distance) < HOME_SCROLL_REST_DISTANCE && Math.abs(speed) < HOME_SCROLL_REST_SPEED) {
    return { units: targetUnits, velocity: 0 };
  }
  return { units: units + speed * dt, velocity: speed };
}

// Project scroll and pointer smoothing use different rates in the source.
const PROJECT_SCROLL_DAMPING = 8;
const PROJECT_SCROLL_REST_DISTANCE = 0.0001;

export function advanceProjectProgress(current: number, target: number, dt: number, reducedMotion: boolean): number {
  if (reducedMotion) return target;

  const progress = current + (target - current) * dampingFactor(dt, PROJECT_SCROLL_DAMPING);
  return Math.abs(target - progress) < PROJECT_SCROLL_REST_DISTANCE ? target : progress;
}
