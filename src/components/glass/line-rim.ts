import { svgNode } from './svg';

/** What a rim is made of, from the inside out: how wide each line is and how light. Half of each is cut off with the
 * glass. The last is lighter at the two sides, as in cursor.css. */
const LINES = [
  [22, 0.022],
  [11, 0.04],
  [2, 0.13]
] as const;
const SIDES = [7, 0.3] as const;
/** The glass itself, over a word, and over something as large as a figure, whose own black it would turn grey. */
const BODY = 0.06;
const LARGE_BODY = 0.018;

export type LineRim = NonNullable<ReturnType<typeof createLineRim>>;

let made = 0;

/** The rim of a glass that is no rectangle, along its line; `tinted` if it may lie on an easter egg (cursor.css). */
export function createLineRim(element: HTMLElement | null, tinted = false) {
  if (!element) return null;
  const svg = svgNode('svg', { class: 'glass-line', 'aria-hidden': 'true' });
  const id = `glass-sides-${++made}`;
  const sides = svgNode('linearGradient', { id }, svgNode('defs', {}, svg));
  for (const [offset, light] of [
    [0, SIDES[1]],
    [0.16, 0],
    [0.84, 0],
    [1, SIDES[1]]
  ]) {
    svgNode('stop', { offset, 'stop-color': '#fff', 'stop-opacity': light }, sides);
  }
  const paths = [
    svgNode('path', { fill: '#fff' }, svg),
    ...LINES.map(([width, light]) =>
      svgNode('path', { fill: 'none', stroke: '#fff', 'stroke-width': width, 'stroke-opacity': light }, svg)
    ),
    svgNode('path', { fill: 'none', stroke: `url(#${id})`, 'stroke-width': SIDES[0] }, svg)
  ];
  if (tinted) paths.push(svgNode('path', { class: 'glass-tint' }, svg));
  // It stays in the page: a node that comes or goes makes the browser work out the styles of the whole page again.
  svg.style.display = 'none';
  element.append(svg);
  let shown = false;
  return {
    show(next: boolean) {
      if (next === shown) return;
      shown = next;
      svg.style.display = shown ? '' : 'none';
    },
    draw(line: string, large = false) {
      paths[0].setAttribute('fill-opacity', String(large ? LARGE_BODY : BODY));
      for (const path of paths) path.setAttribute('d', line);
    }
  };
}
