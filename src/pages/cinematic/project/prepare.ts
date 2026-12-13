import { featureLabels, interestWords } from '@/data/cinematic/findafew';
import { type LogoLayout, prepareLogoLayout } from '@/lib/cinematic/logo/plate-layout';
import { createLogoPlateCache } from '@/lib/cinematic/logo/plate-renderer';

import { buildFeatureCells, FEATURE_MEASURE_FONT, type FeatureCells } from './features';
import { FIGURE_SIZE, layoutNumbers, type NumbersLayout } from './numbers';
import { buildStreets } from './streets';

const DISPLAY = "'Cinematic Anton', sans-serif";
const TEXT = "'Cinematic DM Sans', sans-serif";

export interface PreparedPage {
  readonly layout: LogoLayout;
  readonly features: FeatureCells;
  readonly numbers: NumbersLayout;
}

// What the page draws depends only on its fonts and the stage size, so it is worked out on the first
// visit and kept: opening the page again goes straight to the first frame.
let streets: ReturnType<typeof buildStreets> | undefined;
let prepared: PreparedPage | undefined;
export const plateCache = createLogoPlateCache((width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  return { image: canvas, context };
});

/** The layout from an earlier visit, if there was one. */
export const preparedPage = (): PreparedPage | undefined => prepared;

/** The streets behind the mark, built on the first visit. */
export const pageStreets = () => (streets ??= buildStreets());

/** Waits for the two fonts the page measures with; one that fails to load does not hold the page up. */
export const loadPageFonts = () =>
  Promise.all([document.fonts?.load(`500 12px ${TEXT}`), document.fonts?.load(`400 40px ${DISPLAY}`)]).catch(
    () => undefined
  );

/** Lay out the logo words, the feature cells and the number columns from the loaded fonts, once. */
export const preparePage = (measure: (font: string, text: string) => number): PreparedPage =>
  (prepared ??= {
    layout: prepareLogoLayout(interestWords, measure),
    features: buildFeatureCells(featureLabels, (text) => measure(FEATURE_MEASURE_FONT, text)),
    numbers: layoutNumbers(measure, `400 ${FIGURE_SIZE}px ${DISPLAY}`, `400 19px ${TEXT}`)
  });
