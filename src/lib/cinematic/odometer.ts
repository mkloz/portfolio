import { easeInOutCubic, lerp, segmentProgress, snapProgress } from './easing';

const DIGITS_PER_TURN = 10;
const TURNS = 2;
// The duplicate strip lets the columns run forward through nine to zero.
export const ODOMETER_DIGITS: readonly number[] = Array.from(
  { length: DIGITS_PER_TURN * TURNS },
  (_, row) => row % DIGITS_PER_TURN
);

// The second-screen figures start rolling at different scroll positions.
const ROLL_START = 1.1;
const ROLL_END = 1.48;
const FIGURE_STAGGER = 0.04;
// The strip travels four to nine digits. The character index includes punctuation.
const MINIMUM_TRAVEL = 4;
const TRAVEL_VARIANTS = 6;
const CHARACTER_SEED = 3;
const FIGURE_SEED = 2;

export interface DigitRoll {
  readonly from: number;
  readonly to: number;
}

export function createDigitRoll(digit: number, characterIndex: number, figureIndex: number): DigitRoll {
  const to = digit + DIGITS_PER_TURN;
  const travel = MINIMUM_TRAVEL + ((characterIndex * CHARACTER_SEED + figureIndex * FIGURE_SEED) % TRAVEL_VARIANTS);
  return { from: to - travel, to };
}

export function projectOdometerProgress(screens: number, figureIndex: number, reducedMotion: boolean): number {
  const stagger = figureIndex * FIGURE_STAGGER;
  const progress = segmentProgress(screens, ROLL_START + stagger, ROLL_END + stagger);
  return easeInOutCubic(snapProgress(progress, reducedMotion));
}

/** A column's translateY in em, where each row is one em tall. */
export function digitStripOffset(roll: DigitRoll, easedProgress: number): number {
  return -lerp(roll.from, roll.to, easedProgress);
}
