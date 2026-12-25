import { clamp } from '@/lib/cinematic/easing';

const WORDS = '.roll[data-roll-hover]';
const CONTROLS = 'a,button';

/**
 * The words of a link or a button roll over: each letter steps up out of its line and a copy from below takes its place,
 * first the letter that was touched, then the ones beside it, outward to both ends (letter-roll.css). A roll that has
 * begun is always finished, so a pointer that only passes never leaves a word half turned.
 */
export function rollWords(control: Element, touchedAt?: number) {
  for (const word of control.querySelectorAll<HTMLElement>(WORDS)) {
    if (word.dataset.rolling !== undefined) continue;
    const last = word.childElementCount - 2;
    let from = 0;
    if (touchedAt !== undefined) {
      const { left, width } = word.getBoundingClientRect();
      from = clamp((touchedAt - left) / (width || 1)) * last;
    }
    word.style.setProperty('--from', from.toFixed(1));
    word.dataset.rolling = '';
    const rest = () => delete word.dataset.rolling;
    void Promise.all(word.getAnimations({ subtree: true }).map(({ finished }) => finished)).then(rest, rest);
  }
}

/** For the whole site: a mouse that comes onto a link or a button, or the keyboard's focus. */
export function rollOnHover() {
  document.addEventListener('pointerover', ({ target, relatedTarget, pointerType, clientX }) => {
    if (pointerType !== 'mouse' || !(target instanceof Element)) return;
    const control = target.closest(CONTROLS);
    if (control && !control.contains(relatedTarget as Node | null)) rollWords(control, clientX);
  });
  document.addEventListener('focusin', ({ target }) => {
    if (target instanceof Element && target.matches(`:is(${CONTROLS}):focus-visible`)) rollWords(target);
  });
}
