const SVG = 'http://www.w3.org/2000/svg';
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

let made = 0;

/** The rim of a glass that is no rectangle, along its line. */
export function createLineRim(element: HTMLElement | null) {
  if (!element) return null;
  const node = (name: string, attributes: Record<string, string | number>, parent: Element) => {
    const child = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) child.setAttribute(key, String(value));
    parent.append(child);
    return child;
  };
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'glass-line');
  svg.setAttribute('aria-hidden', 'true');
  const id = `glass-sides-${++made}`;
  const sides = node('linearGradient', { id }, node('defs', {}, svg));
  for (const [offset, light] of [
    [0, SIDES[1]],
    [0.16, 0],
    [0.84, 0],
    [1, SIDES[1]]
  ]) {
    node('stop', { offset, 'stop-color': '#fff', 'stop-opacity': light }, sides);
  }
  const paths = [
    node('path', { fill: '#fff' }, svg),
    ...LINES.map(([width, light]) =>
      node('path', { fill: 'none', stroke: '#fff', 'stroke-width': width, 'stroke-opacity': light }, svg)
    ),
    node('path', { fill: 'none', stroke: `url(#${id})`, 'stroke-width': SIDES[0] }, svg)
  ];
  let shown = false;
  return {
    show(next: boolean) {
      if (next === shown) return;
      shown = next;
      if (shown) element.append(svg);
      else svg.remove();
    },
    draw(line: string, large = false) {
      paths[0].setAttribute('fill-opacity', String(large ? LARGE_BODY : BODY));
      for (const path of paths) path.setAttribute('d', line);
    }
  };
}
