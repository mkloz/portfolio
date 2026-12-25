import type { GlassFilter } from './glass';
import type { LineRim } from './line-rim';
import { boundsOf, smoothLine } from './outline';

/** How much of a glass is over the left and the top edge of the window. That is cut off: on a dense screen Chrome shows
 * the page mirrored there. */
export const pastEdges = ({ left, top }: { readonly left: number; readonly top: number }) =>
  [left, top].map((edge) => Math.max(0, Math.ceil(-edge)));

/** Cuts a pane of glass along a line in the window, with its rim there; one higher than `large` has a fainter body. */
export function cutAlong(
  pane: HTMLElement,
  points: Float32Array,
  glass: GlassFilter | null,
  rim: LineRim | null,
  large = Infinity
) {
  const box = boundsOf(points);
  const [cutX, cutY] = pastEdges(box);
  const [x, y] = [box.left + cutX, box.top + cutY];
  glass?.fit(Math.ceil(box.width), Math.ceil(box.height), cutX, cutY);
  const path = smoothLine(points, -x, -y);
  rim?.draw(path, box.height > large);
  Object.assign(pane.style, {
    translate: `${x.toFixed(1)}px ${y.toFixed(1)}px`,
    width: `${(box.width - cutX).toFixed(1)}px`,
    height: `${(box.height - cutY).toFixed(1)}px`,
    clipPath: `path("${path}")`
  });
}
