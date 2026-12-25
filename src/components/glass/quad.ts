import type { Point } from '@/lib/cinematic/types';

/** Something flat that is turned in space, as it is seen: its corners in the window's pixels, clockwise from the top
 * left. */
export type Quad = Four<Point>;
export type Four<T> = readonly [T, T, T, T];
/** Its corners, each made from one of four things. */
export const eachCorner = <T>([a, b, c, d]: Four<T>, to: (corner: T, i: number) => Point): Quad => [
  to(a, 0),
  to(b, 1),
  to(c, 2),
  to(d, 3)
];

export interface Flat {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly angle: number;
}

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const away = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** The rectangle that is most like it: its middle, its mean sides, and the way it runs. */
export function flatten([a, b, c, d]: Quad): Flat {
  const [left, right] = [middle(a, d), middle(b, c)];
  const { x, y } = middle(left, right);
  return {
    x,
    y,
    width: (away(a, b) + away(d, c)) / 2,
    height: (away(a, d) + away(b, c)) / 2,
    angle: Math.atan2(right.y - left.y, right.x - left.x)
  };
}

/** The corners of a rectangle, turned about its middle. */
export function cornersAt({ x, y, width, height, angle }: Flat): Quad {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const at = (across: number, down: number): Point => ({
    x: x + (across * width * cos - down * height * sin) / 2,
    y: y + (across * width * sin + down * height * cos) / 2
  });
  return [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
}

/** Whether it lies as it would on the page, its sides upright and level to within half a pixel. */
export const isLevel = ([a, b, c, d]: Quad) =>
  [a.y - b.y, d.y - c.y, a.x - d.x, b.x - c.x].every((off) => Math.abs(off) < 0.5) && b.x > a.x && d.y > a.y;

/** What takes a point of a flat sheet, `u` and `v` from 0 to 1 across and down it, to where it is seen. */
export function seenAs([a, b, c, d]: Quad) {
  const [x1, y1, x2, y2] = [b.x - c.x, b.y - c.y, d.x - c.x, d.y - c.y];
  const [x3, y3] = [a.x - b.x + c.x - d.x, a.y - b.y + c.y - d.y];
  const whole = x1 * y2 - x2 * y1 || 1e-6;
  const g = (x3 * y2 - x2 * y3) / whole;
  const h = (x1 * y3 - x3 * y1) / whole;
  return {
    across: [b.x - a.x + g * b.x, b.y - a.y + g * b.y, g] as const,
    down: [d.x - a.x + h * d.x, d.y - a.y + h * d.y, h] as const,
    from: a
  };
}

/** The same for the browser: puts an element of this size, its corner at the origin, where the sheet is seen. */
export function quadMatrix(quad: Quad, width: number, height: number) {
  const { across, down, from } = seenAs(quad);
  const [ax, ay, aw] = across.map((value) => value / width);
  const [dx, dy, dw] = down.map((value) => value / height);
  return `matrix3d(${[ax, ay, 0, aw, dx, dy, 0, dw, 0, 0, 1, 0, from.x, from.y, 0, 1].map((n) => n.toFixed(7)).join()})`;
}

const CORNER_STEPS = 5;
/** Its outline for `clip-path`, with the round corners the flat sheet has. */
export function quadPath(quad: Quad, width: number, height: number, radius: number) {
  const { across, down, from } = seenAs(quad);
  const [ru, rv] = [Math.min(0.5, radius / width), Math.min(0.5, radius / height)];
  const points: string[] = [];
  for (const [side, u, v] of [
    [2, ru, rv],
    [3, 1 - ru, rv],
    [0, 1 - ru, 1 - rv],
    [1, ru, 1 - rv]
  ] as const) {
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const turn = ((side + i / CORNER_STEPS) * Math.PI) / 2;
      const [s, t] = [u + ru * Math.cos(turn), v + rv * Math.sin(turn)];
      const depth = across[2] * s + down[2] * t + 1;
      points.push(
        `${((across[0] * s + down[0] * t + from.x) / depth).toFixed(1)} ${((across[1] * s + down[1] * t + from.y) / depth).toFixed(1)}`
      );
    }
  }
  return `path("M${points.join('L')}Z")`;
}

export const boxOf = (quad: Quad) => {
  const [xs, ys] = [quad.map(({ x }) => x), quad.map(({ y }) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
};
export const shiftBy = (quad: Quad, x: number, y: number) =>
  eachCorner(quad, (corner) => ({ x: corner.x + x, y: corner.y + y }));

const marks = new WeakMap<HTMLElement, Four<HTMLElement>>();
/** Where the corners of an element are seen, however it and what holds it are turned. The browser gives only the upright
 * box round it, so the first time it gets a mark without a size at each corner, and those have one place each. */
export function cornersOf(element: HTMLElement): Quad {
  let four = marks.get(element);
  if (!four?.[0].isConnected) {
    const holder = document.createElement('i');
    holder.className = 'glass-corners';
    holder.setAttribute('aria-hidden', 'true');
    const mark = () => holder.appendChild(document.createElement('b'));
    four = [mark(), mark(), mark(), mark()];
    element.append(holder);
    marks.set(element, four);
  }
  return eachCorner(four, (mark) => {
    const { left, top } = mark.getBoundingClientRect();
    return { x: left, y: top };
  });
}
