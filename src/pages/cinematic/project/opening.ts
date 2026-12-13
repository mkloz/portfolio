import { projectDetails } from '@/data/cinematic/findafew';
import { easeInOutCubic, segmentProgress } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

// Stage layout of the opening (the prototype's PJM).
export const FACTS_BASE = 800;
export const FACT_HEIGHT = 58;
const NAME_BASE = 840;
// The last fact, Tests, is the figure that grows into the numbers.
export const LAST_FACT = projectDetails.findafew.facts.length - 1;

type Held<T> = { readonly current: T };
export interface OpeningElements {
  readonly description: Held<HTMLParagraphElement | null>;
  readonly links: Held<HTMLDivElement | null>;
  readonly facts: Held<(HTMLDivElement | null)[]>;
  readonly factsEnd: Held<HTMLDivElement | null>;
  readonly name: Held<HTMLHeadingElement | null>;
}

export interface Letter {
  readonly element: HTMLElement;
  readonly center: number;
  lift: number;
}

/** Where each of the name's letters sits, for the lift under the pointer. */
export const measureLetters = (glyphs: HTMLElement): Letter[] =>
  [...glyphs.children].map((element) => {
    const letter = element as HTMLElement;
    return { element: letter, center: 40 + letter.offsetLeft + letter.offsetWidth / 2, lift: 0 };
  });

/**
 * The opening hands over to the numbers: the right column moves out in place, the facts leave one by one
 * except Tests, and the name sinks. Before that, the name's letters lift under the pointer.
 * Returns whether any letter is still moving.
 */
export function paintOpening(
  elements: OpeningElements,
  letters: readonly Letter[],
  handoff: number,
  pointer: Point | null,
  rm: boolean
): boolean {
  const out = easeInOutCubic(segmentProgress(handoff, 0, 0.22));
  for (const element of [elements.description.current, elements.links.current]) {
    if (!element) continue;
    element.style.transform = `translateX(${(out * 70).toFixed(1)}px)`;
    element.style.opacity = String(1 - out);
    element.style.visibility = out >= 1 ? 'hidden' : 'visible';
  }
  elements.facts.current.forEach((row, i) => {
    if (!row) return;
    if (i === LAST_FACT) {
      const term = row.querySelector('dt');
      const value = row.querySelector('dd');
      if (term) term.style.opacity = String(1 - segmentProgress(handoff, 0.2, 0.32));
      if (value) value.style.opacity = String(1 - segmentProgress(handoff, 0.3, 0.36));
      row.style.borderTopColor = `rgba(255,255,255,${(0.14 * (1 - segmentProgress(handoff, 0.2, 0.4))).toFixed(3)})`;
      return;
    }
    const leave = easeInOutCubic(segmentProgress(handoff, 0.03 + i * 0.05, 0.24 + i * 0.05));
    row.style.transform = `translateX(${(leave * 70).toFixed(1)}px)`;
    row.style.opacity = String(1 - leave);
  });
  const factsEnd = elements.factsEnd.current;
  if (factsEnd) factsEnd.style.opacity = String(1 - segmentProgress(handoff, 0.2, 0.4));
  const name = elements.name.current;
  if (name) {
    name.style.transform = `translateY(${(easeInOutCubic(segmentProgress(handoff, 0, 0.5)) * 310).toFixed(1)}px)`;
  }
  let lettersMoving = false;
  const lifter = pointer && handoff < 0.04 && !rm ? pointer : null;
  for (const letter of letters) {
    let target = 0;
    if (lifter) {
      const dx = lifter.x - letter.center;
      const dy = lifter.y - (NAME_BASE - 95);
      target = Math.exp((-dx * dx) / (2 * 64 * 64)) * Math.exp((-dy * dy) / (2 * 170 * 170)) * 16;
    }
    letter.lift += (target - letter.lift) * 0.18;
    if (Math.abs(target - letter.lift) > 0.05) lettersMoving = true;
    letter.element.style.transform = letter.lift > 0.02 ? `translateY(${(-letter.lift).toFixed(2)}px)` : 'none';
  }
  return lettersMoving;
}
