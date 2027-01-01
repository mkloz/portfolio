import type { Point } from '@/lib/cinematic/types';
import { content } from '@/lib/content';
import { hintShown, hintWanted } from '@/lib/hints';

// What the pointer says: the word for what a click does, which the dot opens into, and a hint beside a pointer that
// rests on something that answers in a way of its own.

/** How long that word takes to change into another. */
const LABEL_MS = 340;
/** How long the pointer rests before a hint, and the room a hint needs on the right before it changes sides. */
const HINT_REST_MS = 320;
const HINT_ROOM = 190;
/** From the pointer to the middle of a word that stands under it. */
const UNDER = 36;

export interface Hint {
  /** What the visitor learns by doing it: `learnHint(key)` puts the hint away for good. */
  readonly key: string;
  readonly words: string;
}

/** One of the nodes that draw the pointer. */
export function pointerNode(layer: HTMLElement | null, tag: 'i' | 'span', name: string) {
  const node = document.createElement(tag);
  node.className = name;
  node.setAttribute('aria-hidden', 'true');
  layer?.append(node);
  return node;
}

export function createWords(layer: HTMLElement | null, pointer: Point & { readonly in: boolean }) {
  const label = pointerNode(layer, 'span', 'cin-cursor-label');
  const line = label.appendChild(document.createElement('span'));
  const hintNode = pointerNode(layer, 'span', 'cin-cursor-hint');
  // The text nodes that their words are written into.
  for (const node of [line, hintNode]) node.append('');
  let word = '';
  let beside: Point | null = null;
  let under = 0;
  let hint: Hint | null = null;
  let hinting = false;
  let hintTimer = 0;

  const dropHint = () => {
    window.clearTimeout(hintTimer);
    hint = null;
    hinting = false;
    hintNode.classList.remove('is-on');
  };
  const placeHint = () => {
    const left = pointer.x > window.innerWidth - HINT_ROOM;
    hintNode.style.translate = `${pointer.x}px ${pointer.y}px`;
    hintNode.classList.toggle('is-left', left);
  };
  const aimHint = (next: Hint | null) => {
    if (!next || !hintWanted(next.key)) {
      // Shown for the last time, it stays until the pointer leaves the thing it is about.
      if (!next || !hinting || hint?.key !== next.key) dropHint();
      return;
    }
    if (hint?.key !== next.key) dropHint();
    hint = next;
    if (hinting) return;
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      // They may have done it while the hint was waiting.
      if (!hint || !pointer.in || !hintWanted(hint.key)) return;
      hinting = true;
      content(hintNode, hint.words);
      placeHint();
      hintNode.classList.add('is-on');
      hintShown(hint.key);
    }, HINT_REST_MS);
  };

  return {
    nodes: [label, hintNode] as const,
    /** What a click does here, or nothing. */
    say(next: string) {
      if (word === next) return;
      word = next;
      // The last word stays while it closes, and one that takes the place of another steps up into it.
      if (next && label.classList.contains('is-on')) {
        const before = label.offsetWidth;
        content(line, next);
        const timing = { duration: LABEL_MS, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' };
        line.animate(
          [
            { transform: 'translateY(1.3em)', opacity: 0 },
            { transform: 'none', opacity: 1 }
          ],
          timing
        );
        label.animate([{ width: `${before}px` }, { width: `${label.offsetWidth}px` }], timing);
      } else if (next) content(line, next);
      label.classList.toggle('is-on', !!next);
    },
    /** The word opens out of the dot, or stands beside a small thing, from this point; or under the pointer, clear of
     * what is read there. */
    stand(next: Point | null, clear = false) {
      // The last word closes where it stands.
      if (!word) return;
      beside = next;
      under = clear ? UNDER : 0;
      label.classList.toggle('is-beside', !!beside);
    },
    hint: aimHint,
    dropHint,
    /** The hint goes with the pointer. */
    move() {
      if (hinting) placeHint();
    },
    press: () => hintNode.classList.remove('is-on'),
    step() {
      const { x, y } = beside ?? pointer;
      if (word) label.style.translate = `${x.toFixed(1)}px ${(y + under).toFixed(1)}px`;
    }
  };
}
