import { clamp } from './easing';
import { SCORE_END } from './score';

// One scroll unit is 1,000 CSS pixels along the pin, independent of viewport size.
export const HOME_SCROLL_UNIT = 1000;
export const HOME_SCROLL_END = SCORE_END;

/** When each part of a scene plays, in the film's own time. In which order the scenes come, and at what pace, is the
 * score's (score.ts). */
export const HOME_TIMELINE = {
  nameUp: [0.17, 0.61],
  bioOut: [0.06, 0.22],
  dataIn: [0.8, 0.94],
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
  cursor: [5.88, 6],
  click: [6, 6.1],
  shipIn: [6.12, 6.3],
  ship0: 6.3,
  panelOut: [7.42, 7.48],
  shipOut: [7.46, 7.62],
  url: [7.54, 7.64],
  live: 7.64,
  sweep: [7.66, 7.88],
  workIn: [8.41, 8.86],
  // The first and the last project stand in the middle of the reel, and the others at even steps between.
  rows: [8.91, 11.21],
  reelExit: [11.25, 11.82],
  reelOut: [11.44, 11.62],
  // The bridge from the projects to the build. The last project's picture gathers into a drop as the reel rolls away,
  // and falls. Where it lands, the pictures of all the projects splash out of it into their two strips, and the text
  // comes with the rings. Then the strips part.
  dropGather: [11.25, 11.5],
  dropFall: [11.5, 11.62],
  bridgeSplash: [11.62, 12.04],
  bridgeStrip: [11.62, 12.72],
  bridgeTextIn: [11.74, 12.06],
  bridgeRead: [12.12, 12.363],
  bridgeEnding: [12.375, 12.415],
  bridgeTextOut: [12.512, 12.57],
  bridgePart: [12.52, 12.66],
  // The word of the skills stands, and goes dark as the ribbons come over it.
  word: [13.2, 13.26],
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

export function homeScrollUnits(scrollTop: number, pinTop: number): number {
  return clamp((scrollTop - pinTop) / HOME_SCROLL_UNIT, 0, HOME_SCROLL_END);
}

export interface HomeScrollState {
  readonly units: number;
  readonly velocity: number;
}

/** The film follows the page as a weight on a damped spring does, without swinging past: this quick, per second. */
const FOLLOWS = 8.5;
/** A long way is played through rather than jumped over: at so many times itself a second at most, and at least at this
 * speed, in units a second. */
const FASTEST = 3.6;
const SLOWEST_LIMIT = 2.4;
const REST_DISTANCE = 0.0004;
const REST_SPEED = 0.003;

export function advanceHomeScroll(
  { units, velocity }: HomeScrollState,
  targetUnits: number,
  dt: number,
  reducedMotion: boolean
): HomeScrollState {
  if (reducedMotion) return { units: targetUnits, velocity: 0 };

  // Worked out exactly for the time that has passed, so that it moves alike at any frame rate.
  const away = units - targetUnits;
  const push = velocity + FOLLOWS * away;
  const left = Math.exp(-FOLLOWS * dt);
  const next = targetUnits + (away + push * dt) * left;
  const speed = (velocity - FOLLOWS * push * dt) * left;
  const most = Math.max(SLOWEST_LIMIT, Math.abs(away) * FASTEST);
  if (Math.abs(next - units) > most * dt) {
    const held = Math.sign(next - units) * most;
    return { units: units + held * dt, velocity: held };
  }
  if (Math.abs(next - targetUnits) < REST_DISTANCE && Math.abs(speed) < REST_SPEED)
    return { units: targetUnits, velocity: 0 };
  return { units: next, velocity: speed };
}
