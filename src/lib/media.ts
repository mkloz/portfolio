export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A mouse stands for a keyboard: a phone is not asked for what needs one. */
export const hasKeyboard = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** The visitor asked for as little to be loaded as can be: nothing comes before it is needed. */
export const savesData = () => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
