/**
 * The letter step: the same motion as the hover roll on links, played once. Each letter steps up into its line
 * from the line below, one after another; leaving, each steps on up and out. The letters' own line clips them
 * (`.roll` in letter-roll.css), so a letter is out of sight until it arrives.
 */

const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';
/** One line and the clip's room, as in letter-roll.css. */
const STEP = 'calc(1lh + 0.3em)';

export interface StepOptions {
  readonly delay?: number;
  /** Between one letter and the next, in milliseconds. */
  readonly stagger?: number;
  readonly duration?: number;
}

function stop(letters: readonly HTMLElement[]) {
  for (const letter of letters) for (const animation of letter.getAnimations()) animation.cancel();
}

/** Letters step up into place from below, one after another; before their turn they wait out of sight. */
export function stepIn(
  letters: readonly HTMLElement[],
  { delay = 0, stagger = 34, duration = 700 }: StepOptions = {}
): Animation[] {
  stop(letters);
  return letters.map((letter, i) =>
    letter.animate([{ transform: `translateY(${STEP})` }, { transform: 'none' }], {
      duration,
      delay: delay + i * stagger,
      easing: EASE,
      fill: 'backwards'
    })
  );
}

/** Letters step on up and out of their line, one after another, and stay out until the next step in. */
export function stepOut(letters: readonly HTMLElement[], { stagger = 22, duration = 460 }: StepOptions = {}) {
  stop(letters);
  return letters.map((letter, i) =>
    letter.animate([{ transform: 'none' }, { transform: `translateY(calc(-1 * ${STEP}))` }], {
      duration,
      delay: i * stagger,
      easing: EASE,
      fill: 'forwards'
    })
  );
}

/** Shows letters in place at once, as reduced motion needs. */
export function stepSettle(letters: readonly HTMLElement[]) {
  stop(letters);
}
