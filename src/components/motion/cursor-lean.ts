import { clamp, dampingFactor } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { filled, NONE } from './cursor-measure';

/** A button leans by this share of the pointer's offset from its middle, at most this many pixels, across and down. */
const LEAN_SHARE = [0.2, 0.3] as const;
const LEAN_MOST = [7, 5] as const;
const LEAN_FOLLOW = 14;
/** What is larger does not lean. */
export const LEAN_SIZE = [440, 100] as const;
const UPRIGHT: Point = { x: 0, y: 0 };

interface Lean {
  x: number;
  y: number;
  toX: number;
  toY: number;
  written: string;
}

/** The buttons that lean towards the pointer while it is on them, and back. */
export function createLeans() {
  const leans = new Map<HTMLElement, Lean>();
  /** The button under the pointer that leans, and where its middle is without that. */
  let leaning: HTMLElement | null = null;
  const middle = { x: 0, y: 0 };
  const of = (element: HTMLElement): Point => leans.get(element) ?? UPRIGHT;

  return {
    /** How far a button leans now. */
    of,
    /** The same for what is under the pointer, if it is that that leans. */
    under: (element: HTMLElement | null) => (element && element === leaning ? of(element) : UPRIGHT),
    /** Which button leans, and to where; its middle is measured without the lean it has. */
    aim(link: HTMLElement | null, pointer: Point, afresh = false) {
      if (afresh) leaning = null;
      if (link !== leaning) {
        const box = link?.getBoundingClientRect();
        const small = !!box && box.width <= LEAN_SIZE[0] && box.height <= LEAN_SIZE[1];
        leaning = link && box && small && !link.matches(NONE) && filled(getComputedStyle(link)) ? link : null;
        const lean = leaning ? of(leaning) : UPRIGHT;
        if (box) {
          middle.x = box.left + box.width / 2 - lean.x;
          middle.y = box.top + box.height / 2 - lean.y;
        }
      }
      for (const [element, lean] of leans) if (element !== leaning) lean.toX = lean.toY = 0;
      if (!leaning) return;
      let lean = leans.get(leaning);
      if (!lean) leans.set(leaning, (lean = { x: 0, y: 0, toX: 0, toY: 0, written: '' }));
      lean.toX = clamp((pointer.x - middle.x) * LEAN_SHARE[0], -LEAN_MOST[0], LEAN_MOST[0]);
      lean.toY = clamp((pointer.y - middle.y) * LEAN_SHARE[1], -LEAN_MOST[1], LEAN_MOST[1]);
    },
    /** True while any is on its way. */
    step(dt: number, reducedMotion: boolean) {
      let moving = false;
      const follow = reducedMotion ? 1 : dampingFactor(dt, LEAN_FOLLOW);
      for (const [element, lean] of leans) {
        if (reducedMotion) lean.toX = lean.toY = 0;
        lean.x += (lean.toX - lean.x) * follow;
        lean.y += (lean.toY - lean.y) * follow;
        const settled = Math.abs(lean.toX - lean.x) + Math.abs(lean.toY - lean.y) < 0.05;
        if (settled) Object.assign(lean, { x: lean.toX, y: lean.toY });
        else moving = true;
        const written = lean.x || lean.y ? `${lean.x.toFixed(2)}px ${lean.y.toFixed(2)}px` : '';
        if (written !== lean.written) element.style.translate = lean.written = written;
        if (settled && !written) leans.delete(element);
      }
      return moving;
    },
    dispose() {
      for (const element of leans.keys()) element.style.translate = '';
      leans.clear();
    }
  };
}
