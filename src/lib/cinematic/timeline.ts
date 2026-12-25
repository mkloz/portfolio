import { clamp, lerp, segmentProgress } from './easing';

const HOME_SCENE_END = 17.4;
// One scroll unit is 1,000 CSS pixels along the pin, independent of viewport size.
export const HOME_SCROLL_UNIT = 1000;
export const HOME_SCROLL_END = 32.24;

// The logical timeline holds at the first value while the outer scene clock traverses this range.
const HOME_WARP = [3.55, 3.85] as const;
const HOME_WARP_LENGTH = HOME_WARP[1] - HOME_WARP[0];
// The backend focus changes during the warp and therefore uses outer time.
export const HOME_OUTER_FOCUS = [3.56, 3.94] as const;

// The prototype's ribbon caption (K.cap [99, 99.1]) never runs under HOME_SCENE_END.
export const HOME_TIMELINE = {
  nameUp: [0.17, 0.61],
  bioOut: [0.06, 0.22],
  morph: [0.2, 0.88],
  photoOut: [0.72, 1.08],
  dataIn: [0.8, 0.94],
  portraitOut: [0.83, 1.05],
  hudIn: [0.8, 1.05],
  tables: [0.81, 1.81],
  edges: [1.84, 2.1],
  zoom: [2.3, 2.72],
  tilt: [2.9, 3.2],
  mods: [3.1, 3.36],
  api: [3.3, 3.55],
  hlMatch: [3.6, 3.74],
  matchIn: [3.72, 3.96],
  match: [3.98, 4.42],
  matchOut: [4.42, 4.6],
  // The interface comes down onto the other layers, already being drawn. Then the camera rises until it looks down on
  // all four, one inside the other, and they close up into one.
  uiDrop: [4.6, 4.88],
  wires: [4.66, 4.98],
  above: [5, 5.26],
  flat: [5.17, 5.43],
  bar: [5.36, 5.46],
  texts: [5.44, 5.69],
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
  // The first and the last project stand in the middle of the reel, and the others at even steps between.
  rows: [8.91, 11.21],
  reelExit: [11.25, 11.82],
  reelOut: [11.44, 11.62],
  // The bridge from the projects to the skills. The last project's picture gathers into a drop as the reel rolls away,
  // and falls. Where it lands, the pictures of all the projects splash out of it into their two strips, and the text
  // comes with the rings. The strips part, and its full stop jumps off and throws up the word of the skills, letter by
  // letter (skills-word.ts), which goes dark as the ribbons come over it.
  dropGather: [11.25, 11.5],
  dropFall: [11.5, 11.62],
  bridgeSplash: [11.62, 12.04],
  bridgeStrip: [11.62, 12.72],
  bridgeTextIn: [11.74, 12.06],
  bridgeRead: [12.12, 12.363],
  bridgeEnding: [12.375, 12.415],
  bridgeTextOut: [12.512, 12.57],
  bridgePart: [12.52, 12.66],
  bridgeWord: [12.55, 13.06],
  wordBack: [13.28, 13.8],
  thIn: [13.26, 14.8],
  desc: [15.82, 16.4],
  fall: [15.42, 15.9],
  brk: [15.6, 15.78],
  gather: [15.64, 16.4],
  // The letter portrait turns into the photo, from the face outward, as the footer's mark rises.
  toPhoto: [16.42, 16.82],
  wm: [16.42, 16.82]
} as const;

export const HOME_ACTS = [
  ['Data', 1.02, 2.9],
  ['Backend', 2.9, 4.6],
  ['Interface', 4.6, 6.12],
  ['Ship', 6.12, 7.64],
  ['Live', 7.64, 8.18]
] as const;

/** How much of the build is done, from its first table to the live app. */
export const buildProgress = (t: number) => segmentProgress(t, 1, HOME_TIMELINE.live);

export const HOME_REDUCED_KEYS = [
  0, 1.12, 2.2, 2.86, 3.6, 3.72, 3.86, 4.72, 6.34, 7.7, 8.06, 9.2, 9.67, 10.13, 10.59, 11.05, 11.51, 12.47, 13.25, 15.3,
  17.35
] as const;
// The source accepts a key when outer time is at most one thousandth short of it.
const REDUCED_KEY_TOLERANCE = 0.001;

// Pairs of scroll units and outer scene time, in strictly ascending order.
export const HOME_SCROLL_MAP = [
  [0, 0],
  [1.3, 1],
  [3.25, 2.9],
  [4.1, 3.55],
  [5.75, 3.94],
  [6.75, 4.26],
  // Leave the finished group on screen long enough to choose another player.
  [8.85, 4.72],
  [9.4, 4.74],
  // The interface lands on the stack, and is looked down on.
  [9.65, 4.9],
  [11.65, 5.72],
  [12.65, 6.42],
  [14.85, 7.94],
  [15.65, 8.42],
  // One project of the reel takes the next one's place every 320 pixels.
  [16.75, 9.2],
  [18.36, 11.51],
  [19.68, 12.25],
  // Change pace before the text goes, so the full stop makes all its way at one pace.
  [20.08, 12.45],
  [22.08, 12.81],
  [23.96, 13.36],
  [24.54, 13.65],
  [27.44, 15.1],
  [28.64, 15.7],
  [31.64, 17.15],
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
