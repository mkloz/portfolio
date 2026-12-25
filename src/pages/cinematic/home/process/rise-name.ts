import { clamp, easeOutCubic } from '@/lib/cinematic/easing';

import { all, opacity, style } from '../frame-dom';

export const nameLetters = (root: ParentNode) => all<HTMLElement>(root, '.proc-name > span');

/** Show this much of a name, 0 to 1. */
export function riseName(letters: readonly HTMLElement[], shown: number) {
  const name = letters[0]?.parentElement;
  if (!name) return;
  opacity(name, shown > 0 ? 1 : 0);
  if (shown <= 0) return;
  letters.forEach((letter, i) => {
    const up = easeOutCubic(clamp(shown * (1 + 0.08 * letters.length) - 0.08 * i));
    style(letter, 'transform', `translateY(${((1 - up) * 105).toFixed(1)}%)`);
  });
}
