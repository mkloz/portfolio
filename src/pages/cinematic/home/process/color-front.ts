import type { Point } from '@/lib/cinematic/types';

import { opacity, style } from '../frame-dom';

/** How wide the edge between grey and colour is, in the interface's own pixels. */
export const FRONT_EDGE = 90;

/** A layer that holds an element's colour, laid exactly over its grey. */
export interface Tint {
  readonly node: HTMLElement;
  /** Where the front starts, from the layer's own corner. */
  readonly x: number;
  readonly y: number;
  /** The front's reach as it meets the layer, and as it leaves it behind. */
  readonly near: number;
  readonly far: number;
}

/** Offsets rather than boxes on screen: the scene is scaled and tilted, and the layers lie still inside it. */
export function measureTint(node: HTMLElement, root: HTMLElement, source: Point): Tint {
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  let left = 0;
  let top = 0;
  for (let at: HTMLElement | null = node; at && at !== root; at = at.offsetParent as HTMLElement | null) {
    left += at.offsetLeft;
    top += at.offsetTop;
  }
  const x = source.x - left;
  const y = source.y - top;
  return {
    node,
    // A mirrored picture mirrors its mask with it.
    x: node.style.transform === 'scaleX(-1)' ? width - x : x,
    y,
    near: Math.hypot(Math.max(0, -x, x - width), Math.max(0, -y, y - height)),
    far: Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  };
}

/** Colour as far as the front has come. Only a layer the front is crossing carries a mask; the rest are on or off. */
export function paintTint({ node, x, y, near, far }: Tint, reach: number, strength: number) {
  const shown = reach > near ? strength : 0;
  opacity(node, shown);
  if (!shown) return;
  const solid = reach - FRONT_EDGE;
  style(
    node,
    'maskImage',
    solid >= far
      ? 'none'
      : `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px,#000 ${solid.toFixed(1)}px,transparent ${reach.toFixed(1)}px)`
  );
}
