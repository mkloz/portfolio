import type { Point } from '@/lib/cinematic/types';

/** What lies nearer than the page or farther from it, and so moves against it with the pointer: by so many pixels. */
const DEEP = '[data-depth]';
/** Only those in sight are moved, and those this near to it. */
const NEAR = '40px';

export interface Depth {
  /** Where the pointer is, -1 to 1 across and down, smoothed. True if anything in sight moved. */
  look(at: Point): boolean;
  dispose(): void;
}

export function createDepth(): Depth {
  let at: Point = { x: 0, y: 0 };
  let last = '';
  let nodes: readonly HTMLElement[] = [];
  const near = new Set<HTMLElement>();
  const place = (node: HTMLElement) => {
    const by = Number(node.dataset.depth);
    node.style.translate = `${(-at.x * by).toFixed(2)}px ${(-at.y * by * 0.7).toFixed(2)}px`;
  };
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!(target instanceof HTMLElement)) continue;
        if (!isIntersecting) near.delete(target);
        else if (!near.has(target)) {
          near.add(target);
          place(target);
        }
      }
    },
    { rootMargin: NEAR }
  );
  return {
    look({ x, y }) {
      const now = `${x.toFixed(3)} ${y.toFixed(3)}`;
      if (now === last) return false;
      last = now;
      at = { x, y };
      if (!nodes[0]?.isConnected) {
        // Another page has others.
        seen.disconnect();
        near.clear();
        nodes = [...document.querySelectorAll<HTMLElement>(DEEP)];
        for (const node of nodes) seen.observe(node);
      }
      near.forEach(place);
      return near.size > 0;
    },
    dispose() {
      seen.disconnect();
      for (const node of nodes) node.style.translate = '';
    }
  };
}
