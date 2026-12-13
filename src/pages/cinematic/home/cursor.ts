import { dampingFactor } from '@/lib/cinematic/easing';

// The pointer: a dot that is the pointer, and a ring that trails it and grows over anything that answers to it.
const RING_FOLLOW = 16;
const HOVER_TARGETS = 'a,button,[data-hover],.tb,.mod,.wimg,.wt,.wt b,.sc,.proc-match,.lay,.proc-rhit';

export interface HomeCursor {
  /** Follow a mouse move; `inFilm` shows the cursor; `answers` is asked only when no link is under the pointer. */
  move(event: PointerEvent, inFilm: boolean, answers: () => boolean): void;
  hide(): void;
  /** Ease the ring towards the pointer; true while it is still moving. */
  step(dt: number, reducedMotion: boolean): boolean;
}

export function createHomeCursor(dot: HTMLElement | null, ring: HTMLElement | null): HomeCursor {
  const at = { x: -100, y: -100, toX: -100, toY: -100 };
  const show = (shown: boolean) => {
    for (const node of [dot, ring]) if (node) node.style.opacity = shown ? '1' : '0';
  };
  return {
    move(event, inFilm, answers) {
      const target = event.target instanceof Element ? event.target : null;
      at.toX = event.clientX;
      at.toY = event.clientY;
      show(inFilm);
      if (dot) dot.style.transform = `translate(${event.clientX}px,${event.clientY}px)`;
      ring?.classList.toggle('is-big', !!target?.closest(HOVER_TARGETS) || answers());
    },
    hide: () => show(false),
    step(dt, reducedMotion) {
      const follow = reducedMotion ? 1 : dampingFactor(dt, RING_FOLLOW);
      at.x += (at.toX - at.x) * follow;
      at.y += (at.toY - at.y) * follow;
      if (ring) ring.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
      return Math.abs(at.toX - at.x) + Math.abs(at.toY - at.y) > 0.1;
    }
  };
}
