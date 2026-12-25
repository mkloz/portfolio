import { clamp, dampingFactor, smoothstep } from '@/lib/cinematic/easing';
import { pull, rested, spring } from '@/lib/cinematic/spring';

import { attribute } from './frame-dom';
import { REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH } from './reel/geometry';

/**
 * The pictures on the reel's drum bend as it turns: a wave runs down the one in the middle and pushes its rows
 * sideways. Red, green and blue go nearly together, so that the edges show a thread of colour and the picture can still
 * be read. The browser does it with an SVG filter on the picture, and the filter is there only while something moves: a
 * picture at rest is the plain picture.
 */

/** Turning this fast, in rows a second, the wave has three quarters of its strength. A quick scroll does it. */
const FULL_TURN = 3.4;
/** The pointer has to cross a picture faster than this to ripple it, in stage pixels a second, and this much faster
 * for all that a brush can do. */
const BRUSH_FROM = 700;
const BRUSH_RANGE = 2600;
const BRUSH_MOST = 0.62;
/** The spring under the wave: quick, and past its rest once or twice before it lies still. */
const RATE = 17;
const DAMPING = 0.34;
/** Below this the wave cannot be seen, and the plain picture comes back. */
const SLACK = 0.006;
/** How many waves pass a point in a second at full strength, and how far a brushed ripple spreads in one. */
const RUN = 1.5;
const SPREAD = 1.9;

const turnStrength = (rowsPerSecond: number) => Math.tanh(rowsPerSecond / FULL_TURN);
const brushStrength = (speed: number) => BRUSH_MOST * clamp((speed - BRUSH_FROM) / BRUSH_RANGE);
/** The wave belongs to the picture in the middle: whole within half a row of it, gone by the next one's place. */
export const waveShare = (distance: number) => 1 - clamp((Math.abs(distance) - 0.5) / 0.5);

export interface Brush {
  /** The pointer's speed across the picture, in stage pixels a second; its sign is the way across. */
  readonly speed: number;
  /** Where it crosses, as a share of the picture's height. */
  readonly at: number;
}
/** What drives the wave, frame by frame: the drum, or a pointer brushing the picture while the drum stands. */
export function createWave() {
  const strength = spring();
  let run = 0;
  let spread = 1;
  let touched: number | null = null;
  return {
    /** How strong it is now, -1 to 1: it swings through nothing and back as it stops. */
    get strength() {
      return strength.value;
    },
    /** How many waves have gone by. */
    get run() {
      return run;
    },
    /** Where a brush started the ripple and how far that has spread, or null while the drum drives the wave. */
    get touch() {
      return touched === null ? null : { at: touched, spread };
    },
    /** One frame on; true while there is still something to see. */
    step(dt: number, turn: number, brush: Brush | null): boolean {
      let goal = turnStrength(turn);
      if (Math.abs(goal) > SLACK) touched = null;
      else {
        goal = 0;
        const push = brush ? brushStrength(Math.abs(brush.speed)) : 0;
        // A brush waits for the drum's own wave to die away.
        if (brush && push > 0 && (touched !== null || strength.value === 0)) {
          goal = push * Math.sign(brush.speed);
          touched = touched === null ? brush.at : touched + (brush.at - touched) * dampingFactor(dt, 12);
          spread = 1;
        }
      }
      pull(strength, goal, RATE, DAMPING, dt);
      run += strength.value * RUN * dt;
      if (touched !== null) spread += SPREAD * dt;
      if (rested(strength, goal, SLACK) && goal === 0) {
        touched = null;
        return false;
      }
      return true;
    },
    still() {
      strength.value = strength.speed = 0;
      touched = null;
    }
  };
}

const TURN = 2 * Math.PI;
/** The long wave down a picture, with two shorter ones in it so that no two edges come out alike. `down` counts in
 * waves and the shape repeats every whole one; `across` runs 0 to 1. Returns the push sideways and down, -1 to 1. */
export function swellAt(across: number, down: number): readonly [number, number] {
  const lean = down + 0.09 * across;
  return [
    0.76 * Math.sin(TURN * lean) + 0.16 * Math.sin(TURN * (2 * lean + 0.21)) + 0.08 * Math.sin(TURN * (5 * down + 0.4)),
    0.13 * Math.sin(TURN * (down + 1.4 * across))
  ];
}
/** A ripple round the place that was brushed: strongest there, two or three rows of it each way, then nothing. The
 * picture's sides hold still, as a skin's do in its frame, so it stays in its place under the glass. */
export function rippleAt(across: number, down: number): readonly [number, number] {
  const from = down - 0.5;
  const inside = 0.5 - Math.abs(across - 0.5) - RIM;
  return [Math.cos(TURN * from * 5.4) * Math.exp(-((from / 0.115) ** 2)) * smoothstep(clamp(inside / 0.14)), 0];
}

/** One long wave, as a share of the picture's height. The map holds this many, so that wherever the wave has got to
 * the map still covers the picture. */
const WAVE = 0.88;
const WAVES = 3;
/** The brushed ripple's map, in picture heights before it spreads: it covers the picture from any place on it. */
const RIPPLE = 2.3;
/** How far the wave pushes at full strength, as a share of the picture's height, and each colour's part of that. */
const PUSH = 0.042;
const PARTS = [0.84, 1, 1.16] as const;
/** Room round the picture for its edges to move into, as shares of its height, and the one at its sides as a share of
 * the whole width with that room. */
const ROOM = [0.12, 0.03] as const;
const RIM = ROOM[0] / (REEL_IMAGE_WIDTH / REEL_IMAGE_HEIGHT + 2 * ROOM[0]);

/** Red and green of the map say how far sideways and down each pixel is fetched from; grey stays where it is. */
function drawMap(at: (across: number, down: number) => readonly [number, number], repeats: number) {
  const canvas = document.createElement('canvas');
  const width = (canvas.width = 40);
  const height = (canvas.height = 768);
  const context = canvas.getContext('2d');
  if (!context) return '';
  const picture = context.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [sideways, down] = at((x + 0.5) / width, ((y + 0.5) / height) * repeats);
      picture.data.set([127.5 + 127 * sideways, 127.5 + 127 * down, 128, 255], (y * width + x) * 4);
    }
  context.putImageData(picture, 0, 0);
  return canvas.toDataURL();
}

const SVG = 'http://www.w3.org/2000/svg';
const add = (name: string, attributes: Record<string, string | number>, parent: Element) => {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent.append(element);
  return element;
};

/** The part of an element that is the picture, in the element's own pixels. */
interface PictureBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface Bend {
  /** For `filter`. */
  readonly url: string;
  /** Bend the picture in this box. `row` keeps the wave whole from one picture of the drum to the next. */
  set(box: PictureBox, wave: Pick<ReturnType<typeof createWave>, 'run' | 'touch'>, strength: number, row: number): void;
}

let made = 0;
/** Filters for the pictures that can bend at the same time. With `crop`, the element is larger than its picture, and
 * the filter cuts the picture out before it bends it. */
export function createBends(kinds: readonly { readonly crop: boolean }[]) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'reel-wave');
  const maps = { swell: drawMap(swellAt, WAVES), ripple: drawMap(rippleAt, 1) };
  const bends = kinds.map(({ crop }): Bend => {
    const id = `reel-wave-${++made}`;
    const units = { filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse' };
    const filter = add('filter', { id, ...units, 'color-interpolation-filters': 'sRGB' }, svg);
    const images = (['swell', 'ripple'] as const).map((map) =>
      add('feImage', { href: maps[map], preserveAspectRatio: 'none', result: map }, filter)
    );
    const cut = crop ? add('feOffset', { in: 'SourceGraphic', dx: 0, dy: 0, result: 'cut' }, filter) : null;
    const channels = { xChannelSelector: 'R', yChannelSelector: 'G' };
    const pushes = PARTS.map((_, i) => {
      const keep = [0, 1, 2].map((colour) => (colour === i ? 1 : 0));
      const values = `${keep[0]} 0 0 0 0 0 ${keep[1]} 0 0 0 0 0 ${keep[2]} 0 0 0 0 0 1 0`;
      add('feColorMatrix', { in: cut ? 'cut' : 'SourceGraphic', values, result: `only${i}` }, filter);
      return add('feDisplacementMap', { in: `only${i}`, ...channels, result: `pushed${i}` }, filter);
    });
    add('feBlend', { in: 'pushed0', in2: 'pushed1', mode: 'screen', result: 'two' }, filter);
    add('feBlend', { in: 'two', in2: 'pushed2', mode: 'screen' }, filter);
    return {
      url: `url(#${id})`,
      set(box, { run, touch }, strength, row) {
        const { height } = box;
        const [side, end] = ROOM.map((share) => share * height);
        const region = { x: box.x - side, y: box.y - end, width: box.width + 2 * side, height: height + 2 * end };
        for (const [key, value] of Object.entries(region)) {
          attribute(filter, key, value.toFixed(1));
          if (key !== 'y' && key !== 'height') for (const image of images) attribute(image, key, value.toFixed(1));
        }
        if (cut) for (const key of ['x', 'y', 'width', 'height'] as const) attribute(cut, key, box[key].toFixed(1));
        if (touch) {
          const tall = RIPPLE * height * touch.spread;
          attribute(images[1], 'height', tall.toFixed(1));
          attribute(images[1], 'y', (box.y + touch.at * height - tall / 2).toFixed(1));
        } else {
          const wave = WAVE * height;
          const past = run - row / WAVE;
          attribute(images[0], 'height', (WAVES * wave).toFixed(1));
          attribute(images[0], 'y', (region.y + (past - Math.floor(past) - 1) * wave).toFixed(1));
        }
        pushes.forEach((push, i) => {
          attribute(push, 'in2', touch ? 'ripple' : 'swell');
          attribute(push, 'scale', (2 * PUSH * PARTS[i] * height * strength).toFixed(2));
        });
      }
    };
  });
  document.body.append(svg);
  return { bends, dispose: () => svg.remove() };
}
