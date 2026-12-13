import { projectNumbers } from '@/data/cinematic/findafew';
import { easeInOutCubic, lerp, segmentProgress, snapProgress } from '@/lib/cinematic/easing';
import { createDigitRoll, type DigitRoll, digitStripOffset, projectOdometerProgress } from '@/lib/cinematic/odometer';

import { FACTS_BASE } from './opening';

// Stage layout of the numbers (the prototype's PJM).
const BIG_TOP = 648;
export const FIGURE_SIZE = 172;
export const NUMBERS_BASE = 484;
export const NUMBERS_SCALE = 150 / 172;
const NUMBERS_LEFT = 72;
const NUMBERS_WIDTH = 1296;
// Section 2, in screens of scroll: the Tests figure flies into the numbers, they roll, leave, then the features grow.
export const S2 = { fly: [0.6, 1.45], out: [2.05, 2.42], in: [2.38, 2.6], grow: [2.5, 4.0] } as const;

export interface NumbersLayout {
  readonly x: readonly number[];
  readonly width: readonly number[];
  readonly digitWidth: readonly (readonly number[])[];
}
export const DEFAULT_NUMBERS: NumbersLayout = {
  x: [72, 404, 736, 1068],
  width: [300, 300, 300, 300],
  digitWidth: projectNumbers.map(([value]) => [...value].map(() => 0))
};

/** Each column as wide as its figure or caption, with the same space between them. */
export function layoutNumbers(
  measure: (font: string, text: string) => number,
  figureFont: string,
  captionFont: string
): NumbersLayout {
  const captionWidth = projectNumbers.map(([, caption]) => measure(captionFont, caption));
  const width = projectNumbers.map(([value], i) =>
    Math.ceil(Math.max(measure(figureFont, value) * NUMBERS_SCALE, captionWidth[i]))
  );
  const gap = (NUMBERS_WIDTH - width.reduce((a, b) => a + b, 0)) / (projectNumbers.length - 1);
  let x = NUMBERS_LEFT;
  const xs = width.map((w) => {
    const at = Math.round(x);
    x += w + gap;
    return at;
  });
  return {
    x: xs,
    width,
    digitWidth: projectNumbers.map(([value]) => [...value].map((char) => measure(figureFont, char)))
  };
}

/** One odometer roll for each digit of each figure. */
export const createDigitRolls = (): DigitRoll[][] =>
  projectNumbers.map(([value], figure) =>
    [...value].flatMap((char, index) => (/\d/.test(char) ? [createDigitRoll(Number(char), index, figure)] : []))
  );

type Held<T> = { readonly current: T };
export interface NumbersElements {
  readonly big: Held<HTMLDivElement | null>;
  readonly divider: Held<HTMLDivElement | null>;
  readonly figures: Held<(HTMLDivElement | null)[]>;
  readonly columns: Held<(HTMLElement | null)[][]>;
  readonly rules: Held<(HTMLDivElement | null)[]>;
  readonly captions: Held<(HTMLParagraphElement | null)[]>;
}

interface NumbersFrame {
  readonly screens: number;
  readonly handoff: number;
  readonly reducedMotion: boolean;
  readonly layout: NumbersLayout;
  readonly rolls: readonly (readonly DigitRoll[])[];
}

/**
 * Section 2, first screen: the Tests figure flies into the first column, the other figures roll in with
 * their rules and captions, then all of it lifts away.
 */
export function paintNumbers(
  elements: NumbersElements,
  { screens, handoff, reducedMotion: rm, layout, rolls }: NumbersFrame
) {
  const snap = (value: number) => snapProgress(value, rm);
  const fly = easeInOutCubic(snap(segmentProgress(screens, ...S2.fly)));
  const leave = easeInOutCubic(snap(segmentProgress(screens, ...S2.out)));
  const lift = leave * 220;
  const big = elements.big.current;
  if (big) {
    const from = [96, FACTS_BASE - 12 - (BIG_TOP + FIGURE_SIZE * 0.8), 22 / FIGURE_SIZE];
    const to = [layout.x[0] - 1004, NUMBERS_BASE - (BIG_TOP + FIGURE_SIZE * 0.8), NUMBERS_SCALE];
    const scale = Math.exp(lerp(Math.log(from[2]), Math.log(to[2]), fly));
    big.style.transform = `translate(${lerp(from[0], to[0], fly).toFixed(1)}px,${(lerp(from[1], to[1], fly) - lift).toFixed(1)}px) scale(${scale.toFixed(4)})`;
    // Reduced motion: the figure takes the fact's place the moment the fact hides, so they never overlap.
    const shown = rm ? handoff : segmentProgress(screens, 0.6, 0.66);
    big.style.opacity = String(shown * (1 - leave));
  }
  const divider = elements.divider.current;
  if (divider) divider.style.opacity = String(1 - segmentProgress(screens, 0.6, 1.0));
  projectNumbers.forEach((_, i) => {
    const figure = elements.figures.current[i];
    if (figure) {
      const roll = projectOdometerProgress(screens, i, rm);
      figure.style.opacity = String(Math.min(1, roll * 3) * (1 - leave));
      figure.style.transform = `translateY(${-lift}px) scale(${NUMBERS_SCALE})`;
      elements.columns.current[i].forEach((column, c) => {
        const digit = rolls[i][c];
        if (column && digit) column.style.transform = `translateY(${digitStripOffset(digit, roll).toFixed(3)}em)`;
      });
    }
    const rule = elements.rules.current[i];
    if (rule) {
      const e = easeInOutCubic(segmentProgress(screens, 1.15 + i * 0.05, 1.45 + i * 0.05));
      rule.style.opacity = String(e * (1 - leave));
      rule.style.transform = `translateY(${-lift}px) scaleX(${e.toFixed(3)})`;
    }
    const caption = elements.captions.current[i];
    if (caption) {
      caption.style.opacity = String(segmentProgress(screens, 1.25 + i * 0.05, 1.5 + i * 0.05) * (1 - leave));
      caption.style.transform = `translateY(${-lift}px)`;
    }
  });
}
