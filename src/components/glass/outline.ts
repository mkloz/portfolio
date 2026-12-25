import { inPieces, type Task, whole } from '@/lib/cinematic/pieces';

import { type GlassLook, keepMap, paintMap } from './glass';

// Glass in the shape of what is drawn and not of its box: a letter, a word, a figure cut out of a photo. The thing is
// drawn small and white, and the glass is everything within some room of it, with its inner corners filled as a drop
// would fill them. The outline is traced round that, and the map for its bend is worked out from it.

/** How many points an outline has; the ones of any two can be paired, and one turned into the other. */
export const POINTS = 160;
/** The drawing it is traced from has at most so many cells, unless it asks for more. */
const CELLS = 45_000;
const KEPT_MOST = 60;

export interface Outline {
  /** Its box, in the pixels of what was drawn. */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** Across and down, one point after another, clockwise from the middle of its top, from the middle of the box. */
  readonly points: Float32Array;
  /** How far each pixel of the box is fetched from, for the filter. */
  map(look: GlassLook): string;
}

// What follows runs in the frame of the first hover, mostly before the browser has made it quick, so its inner loops make
// no arrays.

/** The distances to the nearest cell where `zero` holds, by their squares along rows and then columns (Felzenszwalb). */
function distances(zero: (cell: number) => boolean, wide: number, high: number): Float32Array {
  const FAR = 1e12;
  const field = new Float64Array(wide * high);
  for (let i = 0; i < field.length; i++) field[i] = zero(i) ? 0 : FAR;
  const most = Math.max(wide, high);
  const [line, hull, from] = [new Float64Array(most), new Int32Array(most), new Float64Array(most + 1)];
  const sweep = (start: number, step: number, length: number) => {
    for (let q = 0; q < length; q++) line[q] = field[start + q * step];
    let k = 0;
    hull[0] = 0;
    from[0] = -Infinity;
    from[1] = Infinity;
    for (let q = 1; q < length; q++) {
      const own = line[q] + q * q;
      let s = -Infinity;
      for (; k >= 0; k--) {
        const at = hull[k];
        s = (own - line[at] - at * at) / (2 * (q - at));
        if (s > from[k]) break;
      }
      hull[++k] = q;
      from[k] = s;
      from[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < length; q++) {
      while (from[j + 1] < q) j++;
      field[start + q * step] = (q - hull[j]) ** 2 + line[hull[j]];
    }
  };
  for (let x = 0; x < wide; x++) sweep(x, wide, high);
  for (let y = 0; y < high; y++) sweep(y * wide, 1, wide);
  return Float32Array.from(field, Math.sqrt);
}

/** The same to what is drawn. The picture itself is not kept. */
function distancesToInk(context: CanvasRenderingContext2D, wide: number, high: number) {
  const { data } = context.getImageData(0, 0, wide, high);
  return distances((cell) => data[cell * 4 + 3] > 110, wide, high);
}

/** Where the outline goes through a square of four cells, by which of them are inside: from one side to another, with
 * the inside on its right. 0 is the upper side, 1 the right, 2 the lower and 3 the left. */
const WAYS: readonly (readonly [number, number])[][] = [
  [],
  [[0, 3]],
  [[1, 0]],
  [[1, 3]],
  [[2, 1]],
  [
    [0, 3],
    [2, 1]
  ],
  [[2, 0]],
  [[2, 3]],
  [[3, 2]],
  [[0, 2]],
  [
    [1, 0],
    [3, 2]
  ],
  [[1, 2]],
  [[3, 1]],
  [[0, 1]],
  [[3, 0]],
  []
];

/** The longest line where the field is 0, as points one after another. */
function trace(field: Float32Array, wide: number, high: number): number[] {
  const next = new Map<number, number>();
  /** Every side of every square, by the cell it begins at and whether it goes across or down. */
  const side = (x: number, y: number, which: number) =>
    which === 0
      ? 2 * (y * wide + x)
      : which === 2
        ? 2 * ((y + 1) * wide + x)
        : 2 * (y * wide + x + (which === 1 ? 1 : 0)) + 1;
  for (let y = 0; y < high - 1; y++) {
    for (let x = 0; x < wide - 1; x++) {
      const cell = y * wide + x;
      const inside =
        (field[cell] > 0 ? 1 : 0) |
        (field[cell + 1] > 0 ? 2 : 0) |
        (field[cell + wide + 1] > 0 ? 4 : 0) |
        (field[cell + wide] > 0 ? 8 : 0);
      if (inside === 0 || inside === 15) continue;
      for (const [from, to] of WAYS[inside]) next.set(side(x, y, from), side(x, y, to));
    }
  }
  const at = (id: number) => {
    const cell = id >> 1;
    const [a, b] = [field[cell], field[cell + (id & 1 ? wide : 1)]];
    const share = a / (a - b || 1);
    const [x, y] = [cell % wide, Math.floor(cell / wide)];
    return id & 1 ? [x, y + share] : [x + share, y];
  };
  let longest: number[] = [];
  while (next.size) {
    const loop: number[] = [];
    let [id] = next.keys();
    for (let to = next.get(id); to !== undefined; id = to, to = next.get(id)) {
      next.delete(id);
      loop.push(...at(id));
    }
    if (loop.length > longest.length) longest = loop;
  }
  return longest;
}

/** The same line through this many points, evenly apart, from the middle of its top. */
function spread(line: readonly number[], count: number): Float32Array {
  const size = line.length / 2;
  const lengths = [0];
  let [least, most] = [Infinity, -Infinity];
  for (let i = 0; i < size; i++) {
    const j = (i + 1) % size;
    lengths.push(lengths[i] + Math.hypot(line[2 * j] - line[2 * i], line[2 * j + 1] - line[2 * i + 1]));
    least = Math.min(least, line[2 * i]);
    most = Math.max(most, line[2 * i]);
  }
  const middle = (least + most) / 2;
  let first = 0;
  let highest = Infinity;
  for (let i = 0; i < size; i++) {
    if (Math.abs(line[2 * i] - middle) > 1.5 || line[2 * i + 1] >= highest) continue;
    highest = line[2 * i + 1];
    first = i;
  }
  const points = new Float32Array(2 * count);
  const whole = lengths[size];
  for (let k = 0, i = first; k < count; k++) {
    const along = lengths[first] + (k * whole) / count;
    while (lengths[(i % size) + 1] + (i >= size ? whole : 0) < along) i++;
    const [a, b] = [i % size, (i + 1) % size];
    const share = (along - (i >= size ? whole : 0) - lengths[a]) / (lengths[a + 1] - lengths[a] || 1);
    points[2 * k] = line[2 * a] + (line[2 * b] - line[2 * a]) * share;
    points[2 * k + 1] = line[2 * a + 1] + (line[2 * b + 1] - line[2 * a + 1]) * share;
  }
  return points;
}

/** Each value becomes the mean of those round it, across and then down. */
function soften(field: Float32Array, wide: number, high: number, reach: number) {
  if (reach < 1) return;
  const line = new Float32Array(Math.max(wide, high));
  const run = (start: number, step: number, length: number) => {
    for (let i = 0; i < length; i++) line[i] = field[start + i * step];
    let sum = 0;
    let count = 0;
    for (let i = -reach; i < length; i++) {
      if (i + reach < length) {
        sum += line[i + reach];
        count++;
      }
      if (i - reach - 1 >= 0) {
        sum -= line[i - reach - 1];
        count--;
      }
      if (i >= 0) field[start + i * step] = sum / count;
    }
  };
  for (let y = 0; y < high; y++) run(y * wide, 1, wide);
  for (let x = 0; x < wide; x++) run(x, wide, high);
}

const kept = new Map<string, Outline | null>();

/** The outline of what `draw` draws in a box of this size, this far out from it, with inner corners at least `fill` round.
 * What is drawn for the same key has to be the same. One that is to be turned into others keeps the usual `count`. */
export function traceOutline(...order: Order): Outline | null {
  const known = kept.get(order[0]);
  if (known !== undefined) return known;
  return keep(order[0], whole(make(...order)));
}

/** The same ahead of time, in pieces. */
export const traceAhead = (...order: Order): Task =>
  inPieces(
    make(...order),
    (made) => keep(order[0], made),
    () => !kept.has(order[0])
  );

type Order = [
  key: string,
  size: readonly [number, number],
  room: number,
  fill: number,
  draw: (context: CanvasRenderingContext2D) => void,
  more?: { readonly count?: number; readonly cells?: number }
];
function keep(key: string, made: Outline | null) {
  if (kept.size >= KEPT_MOST) kept.delete(kept.keys().next().value ?? '');
  kept.set(key, made);
  return made;
}

function* make(
  ...[key, [width, height], room, fill, draw, { count = POINTS, cells = CELLS } = {}]: Order
): Generator<undefined, Outline | null> {
  const pad = room + fill + 4;
  const scale = Math.min(1, Math.sqrt(cells / ((width + 2 * pad) * (height + 2 * pad))));
  const canvas = document.createElement('canvas');
  const wide = (canvas.width = Math.ceil((width + 2 * pad) * scale));
  const high = (canvas.height = Math.ceil((height + 2 * pad) * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.setTransform(scale, 0, 0, scale, pad * scale, pad * scale);
  context.fillStyle = '#fff';
  draw(context);
  const near = distancesToInk(context, wide, high);
  yield;
  const reach = (room + fill) * scale;
  const deepIn = distances((cell) => near[cell] > reach, wide, high);
  yield;
  // The cells are taken for in or out, so the line would step along anything that runs at a slant.
  const field = Float32Array.from(deepIn, (value) => value - fill * scale - 0.5);
  soften(field, wide, high, 1);
  soften(field, wide, high, 1);
  yield;
  const line = trace(field, wide, high);
  if (line.length < 24) return null;
  const points = spread(line, count);
  for (let i = 0; i < points.length; i++) points[i] = (points[i] + 0.5) / scale - pad;
  const box = boundsOf(points);
  for (let i = 0; i < points.length; i += 2) {
    points[i] -= box.left + box.width / 2;
    points[i + 1] -= box.top + box.height / 2;
  }

  return {
    ...box,
    points,
    map({ depth, bend }) {
      const name = `outline ${key} ${depth.toFixed(1)} ${bend.toFixed(1)}`;
      return keepMap(name, () => {
        const deep = distances((cell) => field[cell] <= 0, wide, high);
        const [across, down] = [new Float32Array(deep.length), new Float32Array(deep.length)];
        for (let y = 1; y < high - 1; y++) {
          for (let x = 1; x < wide - 1; x++) {
            const cell = y * wide + x;
            // Outside, it goes on as at the edge, so that nothing jumps there.
            const inward = 1 - deep[cell] / scale / depth;
            if (inward <= 0) continue;
            const from = deep[cell] > 0 ? deep : near;
            const sign = from === deep ? -1 : 1;
            const ox = sign * (from[cell + 1] - from[cell - 1]);
            const oy = sign * (from[cell + wide] - from[cell - wide]);
            const slope = inward ** 2 / (Math.sqrt(ox * ox + oy * oy) || 1);
            across[cell] = ox * slope;
            down[cell] = oy * slope;
          }
        }
        const reach = Math.round(depth * scale * 0.3);
        for (const push of [across, down]) soften(push, wide, high, reach);
        const [fromX, fromY] = [(box.left + pad) * scale, (box.top + pad) * scale];
        const [w, h] = [box.width, box.height].map((side) => Math.max(2, Math.round(side * scale)));
        return paintMap(w, h, (i, j, to) => {
          const cell =
            Math.min(high - 1, Math.max(0, Math.round(fromY + j))) * wide +
            Math.min(wide - 1, Math.max(0, Math.round(fromX + i)));
          to.x = across[cell];
          to.y = down[cell];
          return true;
        });
      });
    }
  };
}

/** The points of a rectangle with round corners, about its middle, as those of an outline are: by them the one can be
 * turned into the other. */
export function roundPoints(width: number, height: number, radius: number, into = new Float32Array(2 * POINTS)) {
  const [halfW, halfH] = [width / 2, height / 2];
  const r = Math.max(0, Math.min(radius, halfW, halfH));
  const [flatW, flatH, bow] = [halfW - r, halfH - r, (Math.PI / 2) * r];
  const whole = 4 * (flatW + flatH + bow);
  for (let k = 0; k < POINTS; k++) {
    let along = (k * whole) / POINTS;
    // Quarter by quarter: half a side, a corner, half the next side.
    const quarter = Math.min(3, Math.floor((4 * along) / whole));
    along -= (quarter * whole) / 4;
    const [first, second] = quarter % 2 ? [flatH, flatW] : [flatW, flatH];
    const turn = Math.min(Math.PI / 2, Math.max(0, (along - first) / (r || 1)));
    const x = along < first ? along : first + r * Math.sin(turn);
    const y = -second - r * Math.cos(turn) + Math.max(0, along - first - bow);
    const [a, b] = quarter === 0 ? [x, y] : quarter === 1 ? [-y, x] : quarter === 2 ? [-x, -y] : [y, -x];
    into[2 * k] = a;
    into[2 * k + 1] = b;
  }
  return into;
}

/** The box round points, across and down, one after another. */
export function boundsOf(points: Float32Array) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    left = Math.min(left, points[i]);
    right = Math.max(right, points[i]);
    top = Math.min(top, points[i + 1]);
    bottom = Math.max(bottom, points[i + 1]);
  }
  return { left, top, width: right - left, height: bottom - top };
}

/** Whether a point, from the middle of its box, is inside an outline. */
export function within({ points }: Outline, x: number, y: number) {
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [points[i], points[i + 1], points[j], points[j + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** A smooth line through the points, moved by this much, for `clip-path` and for SVG. */
export function smoothLine(points: Float32Array, x: number, y: number) {
  const size = points.length;
  let line = '';
  for (let i = 0; i < size; i += 2) {
    const [ax, ay] = [points[i] + x, points[i + 1] + y];
    const [bx, by] = [points[(i + 2) % size] + x, points[(i + 3) % size] + y];
    if (!i) line = `M${((points[size - 2] + x + ax) / 2).toFixed(1)} ${((points[size - 1] + y + ay) / 2).toFixed(1)}`;
    line += `Q${ax.toFixed(1)} ${ay.toFixed(1)} ${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
  }
  return `${line}Z`;
}
