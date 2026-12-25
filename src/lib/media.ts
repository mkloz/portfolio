export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A mouse stands for a keyboard: a phone is not asked for what needs one. */
export const hasKeyboard = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
