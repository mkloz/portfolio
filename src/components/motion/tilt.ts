import { clamp } from '@/lib/cinematic/easing';
import { pull, rested, type Spring, spring } from '@/lib/cinematic/spring';

/** What turns to the pointer as a card on a string would, with its picture a little behind it. */
const TILTS = '[data-tilt]';
/** The most it turns, in degrees, across and down, and how it follows and comes back. */
const TURN = [7, 5] as const;
const FOLLOWS = [10, 0.62] as const;
/** The picture is this much larger than its frame, and slides in it, in pixels. */
const DEEPER = 1.045;
const SLIDES = 10;

export interface Tilt {
  /** The pointer is here, on this element. */
  aim(element: Element | null, x: number, y: number): void;
  /** Turn what is still turning; true while anything is. */
  step(dt: number): boolean;
  dispose(): void;
}

export function createTilt(): Tilt {
  const cards = new Map<HTMLElement, { x: number; y: number; across: Spring; down: Spring }>();
  const clear = (card: HTMLElement) => {
    card.style.transform = '';
    const picture = card.querySelector('img');
    if (picture) picture.style.transform = '';
  };
  return {
    aim(element, x, y) {
      const over = element?.closest<HTMLElement>(TILTS) ?? null;
      for (const [card, at] of cards) if (card !== over) at.x = at.y = 0;
      if (!over) return;
      let at = cards.get(over);
      if (!at) cards.set(over, (at = { x: 0, y: 0, across: spring(), down: spring() }));
      const box = over.getBoundingClientRect();
      at.x = clamp(((x - box.left) / box.width) * 2 - 1, -1, 1);
      at.y = clamp(((y - box.top) / box.height) * 2 - 1, -1, 1);
    },
    step(dt) {
      let moving = false;
      for (const [card, { x, y, across, down }] of cards) {
        pull(across, x, ...FOLLOWS, dt);
        pull(down, y, ...FOLLOWS, dt);
        const still = [rested(across, x, 0.002), rested(down, y, 0.002)].every(Boolean);
        if (still && !x && !y) {
          clear(card);
          cards.delete(card);
          continue;
        }
        moving ||= !still;
        const [turned, tipped] = [across.value * TURN[0], -down.value * TURN[1]];
        card.style.transform = `perspective(1100px) rotateX(${tipped.toFixed(2)}deg) rotateY(${turned.toFixed(2)}deg)`;
        const picture = card.querySelector('img');
        if (picture) {
          const [left, top] = [-across.value * SLIDES, -down.value * SLIDES];
          picture.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) scale(${DEEPER})`;
        }
      }
      return moving;
    },
    dispose() {
      for (const card of cards.keys()) clear(card);
      cards.clear();
    }
  };
}
