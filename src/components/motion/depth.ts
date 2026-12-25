import type { Point } from '@/lib/cinematic/types';

/** What lies nearer than the page or farther from it, and so moves against it with the pointer: by so many pixels. */
const DEEP = '[data-depth]';

export interface Depth {
  /** Where the pointer is, -1 to 1 across and down, smoothed. True if anything moved. */
  look(at: Point): boolean;
  dispose(): void;
}

export function createDepth(): Depth {
  let last = '';
  return {
    look({ x, y }) {
      const now = `${x.toFixed(3)} ${y.toFixed(3)}`;
      if (now === last) return false;
      last = now;
      const nodes = document.querySelectorAll<HTMLElement>(DEEP);
      for (const node of nodes) {
        const by = Number(node.dataset.depth);
        node.style.translate = `${(-x * by).toFixed(2)}px ${(-y * by * 0.7).toFixed(2)}px`;
      }
      return nodes.length > 0;
    },
    dispose() {
      for (const node of document.querySelectorAll<HTMLElement>(DEEP)) node.style.translate = '';
    }
  };
}
