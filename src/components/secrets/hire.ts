import './hire.css';

import { letterTyped } from '@/lib/letter-typed';
import { reducedMotion } from '@/lib/media';
import { findSecret } from '@/lib/secrets';

import { pageBusy } from './page-busy';
import { cornerOpen, pagePlaces } from './switches';

// Typed anywhere, HIRE comes up letter by letter as large as the window. Finished, it turns into an answer, and the page
// goes to where that can be done.

const WORD = 'HIRE';
const ANSWER = 'Good idea';
/** The first two letters could begin anything else; from here on they show. */
const SHOWS_FROM = 2;
/** Left unfinished for so long, it goes again. */
const WAITS_MS = 1500;
const IN = { duration: 460, easing: 'cubic-bezier(0.2, 1, 0.3, 1)' } as const;
const OUT = { duration: 340, easing: 'cubic-bezier(0.7, 0, 0.84, 0)' } as const;
const STAGGER = 28;
/** The word stands for so long before it is answered, and the answer before the page goes. */
const STANDS_MS = 420;
const ANSWERED_MS = 1050;

/** To the footer, where the ways to reach me are, as the home page goes there itself. */
function goToContact() {
  const { negative } = pagePlaces.current;
  if (typeof negative === 'function') return negative();
  window.location.assign('/#contact');
}

/** Watch for the word. Returns a stop. */
export function watchHire() {
  let typed = 0;
  let layer: HTMLElement | null = null;
  let line: HTMLElement | null = null;
  let answered = false;
  const timers = new Set<number>();
  const later = (act: () => void, after: number) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      act();
    }, after);
    timers.add(timer);
  };
  const hush = () => {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
  };

  const letters = (parent: HTMLElement, text: string, from = 0) =>
    Array.from(text, (letter, i) => {
      const span = document.createElement('span');
      span.textContent = letter;
      parent.append(span);
      if (!reducedMotion())
        span.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], {
          ...IN,
          delay: (from + i) * STAGGER,
          fill: 'backwards'
        });
      return span;
    });
  const newLine = () => {
    const next = document.createElement('span');
    next.className = 'hire-line';
    layer?.append(next);
    return next;
  };
  const leave = (gone: HTMLElement | null) => {
    if (!gone) return;
    const still = reducedMotion();
    Array.from(gone.children).forEach((letter, i) => {
      if (!still)
        letter.animate([{ transform: 'none' }, { transform: 'translateY(-105%)' }], {
          ...OUT,
          delay: i * STAGGER,
          fill: 'both'
        });
    });
    window.setTimeout(() => gone.remove(), still ? 0 : OUT.duration + gone.children.length * STAGGER);
  };
  const drop = () => {
    hush();
    typed = 0;
    const going = layer;
    if (going) going.dataset.gone = 'true';
    leave(line);
    layer = line = null;
    answered = false;
    window.setTimeout(() => going?.remove(), 900);
  };

  const answer = () => {
    if (!layer) return;
    leave(line);
    layer.dataset.said = 'true';
    line = newLine();
    letters(line, ANSWER, 4);
    later(() => {
      goToContact();
      drop();
      findSecret('hire');
    }, ANSWERED_MS);
  };

  const onKey = (event: KeyboardEvent) => {
    const letter = letterTyped(event);
    if (!letter || answered || pageBusy()) return;
    if (letter !== WORD[typed]) {
      if (layer) drop();
      typed = letter === WORD[0] ? 1 : 0;
      return;
    }
    typed++;
    hush();
    later(drop, WAITS_MS);
    if (typed < SHOWS_FROM) return;
    if (!layer) {
      cornerOpen.set(false);
      layer = document.createElement('div');
      layer.className = 'hire';
      layer.setAttribute('aria-hidden', 'true');
      document.body.append(layer);
      line = newLine();
      letters(line, WORD.slice(0, typed));
    } else if (line) letters(line, letter);
    if (typed < WORD.length) return;
    answered = true;
    hush();
    later(answer, STANDS_MS);
  };
  window.addEventListener('keydown', onKey, { passive: true });
  return () => {
    window.removeEventListener('keydown', onKey);
    hush();
    layer?.remove();
  };
}
