import './space.css';

import { clamp, dampingFactor, smoothstep } from '@/lib/cinematic/easing';
import { createPace } from '@/lib/cinematic/pace';
import { driftDemand, type FrameDemand } from '@/lib/cinematic/scheduler';
import { quickness } from '@/lib/cinematic/stir';
import type { FrameTiming, HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { PICTURE_SIDE, type Pile } from './pile';
import type { Space } from './space-gl';

/** What it costs to draw it, from the best down: the most pixels to a CSS one, and how many samples smooth the edge of a
 * block. A machine that does not keep up with its screen steps down, to the last one only where movement stutters. */
const DETAIL = [
  { density: 2, samples: 4 },
  { density: 1.5, samples: 4 },
  { density: 1.25, samples: 2 },
  { density: 1, samples: 2 }
] as const;
/** On a window of more pixels than this each counts for less, and the last step is one like the others. */
const VAST = 5e6;
/** So many frames of movement are looked at together. */
const LOOKED_AT = 14;
/** The dust alone is drawn at most this often; and it settles once nobody has moved for a while. */
const DRIFT_MS = 30;
const REST_MS = 45_000;
const SETTLE_MS = 5000;
/** How often to ask whether the shaders are ready, and how many times a lost context is made again. */
const ASK_MS = 60;
const RENEWS = 2;
/** How far the dust goes by for each thousand pixels of scroll, and how far the viewer leans with the pointer. */
const TRAVELS = 0.34;
const LEANS = [0.035, 0.03] as const;
/** The colours of the pictures come apart as they go by with the scroll, in thousands of pixels a second, and less so
 * as the viewer looks round, in half windows a second. */
const SCROLLS = [0.15, 1.8] as const;
const LOOKS = [0.5, 4] as const;
const LOOKS_MOST = 0.5;
/** The flakes in front of the page: where in the window each starts, in shares of it, how large it is, and how near. */
const FLAKES = [
  { x: 0.07, y: 0.3, size: 13, near: 1.5 },
  { x: 0.31, y: 0.86, size: 8, near: 1.25 },
  { x: 0.46, y: 0.12, size: 10, near: 1.35 },
  { x: 0.66, y: 0.62, size: 7, near: 1.2 },
  { x: 0.83, y: 0.2, size: 20, near: 2 },
  { x: 0.94, y: 0.78, size: 12, near: 1.45 }
] as const;
/** The share of the window that a flake falls in a second. */
const FALLS = 0.009;
const wrap = (value: number) => value - Math.floor(value);

/** How light a picture is on the whole, 0 to 1. */
function lightOf(bitmap: ImageBitmap): number {
  const side = 8;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return 0.5;
  context.drawImage(bitmap, 0, 0, side, side);
  const { data } = context.getImageData(0, 0, side, side);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.21 * data[i] + 0.72 * data[i + 1] + 0.07 * data[i + 2];
  return sum / 255 / (side * side);
}

/** What the space is seen from in one frame. */
interface SpaceView extends FrameTiming {
  readonly geometry: StageGeometry;
  readonly pointer: HomeFrame['pointer'];
  /** How far the page or the film has gone by, in thousands of pixels. */
  readonly scrolled: number;
  readonly shown: number;
  /** Something opaque lies over all of it. */
  readonly covered?: boolean;
  /** Blocks are to come before long. */
  readonly soon?: boolean;
}

export interface SpaceHost {
  /** Draws what was put on the pile for this frame, in the dust it all stands in. */
  paint(view: SpaceView): FrameDemand;
  /** The pictures that sheets on the pile show, by their place in the list; they take the place of those before. */
  load(files: readonly string[]): void;
  dispose(): void;
}

interface Prints {
  /** The headers of the tables, in a grid of cells, and how many of their pixels go to one of the schema's units. */
  readonly tables?: readonly [HTMLCanvasElement, readonly [number, number], number];
  /** What is printed on the blocks, in a grid of cells; and the words for the ring. */
  readonly names?: readonly [HTMLCanvasElement, readonly [number, number]];
  readonly words?: HTMLCanvasElement;
}

interface HostOptions {
  readonly element: HTMLElement;
  readonly pile: Pile;
  readonly prints: () => Promise<Prints> | Prints;
  readonly invalidate: () => void;
  /** It cannot be drawn here. */
  readonly onMissing: () => void;
}

/**
 * The space behind a page: it brings the engine (space-gl.ts) once the page is there, keeps it no finer than the machine
 * can draw, lets the dust fall and settle, and moves the few flakes that are nearer than the page itself.
 */
export function createSpaceHost({ element, pile, prints, invalidate, onMissing }: HostOptions): SpaceHost {
  const back = document.createElement('div');
  back.className = 'space-back';
  const front = document.createElement('div');
  front.className = 'space-front';
  const flakes = FLAKES.map(() => front.appendChild(document.createElement('i')));
  element.append(back, front);

  let live = true;
  let space: Space | null = null;
  let renews = 0;
  let bitmaps: (ImageBitmap | undefined)[] = [];
  const letGo = () => {
    for (const bitmap of bitmaps) bitmap?.close();
    bitmaps = [];
  };
  let loading = 0;
  /** The pictures that are still to go to the graphics card, one in a frame, and those there that lack smaller copies. */
  let waiting: number[] = [];
  let sent: number[] = [];
  let detail = 0;
  const pace = createPace(LOOKED_AT);
  let moving = false;
  let at = 0;
  let parts = 0;
  let input = '';
  let active = 0;
  let drawn = '';
  let still = false;
  let rehearsed = false;

  /** Where the page and the pointer were a frame ago. */
  const was = { scrolled: NaN, x: 0, y: 0 };

  const start = async () => {
    const [{ createSpace }, { tables, names, words }] = await Promise.all([
      import('./space-gl'),
      // What is printed is set in the page's own faces.
      Promise.resolve(document.fonts?.ready).then(prints)
    ]);
    if (!live) return;
    const made = createSpace(() => {
      space?.dispose();
      space = null;
      if (live && renews++ < RENEWS) begin();
      else if (live) onMissing();
    });
    if (!made) {
      onMissing();
      return;
    }
    if (tables) made.setTables(...tables);
    if (names) made.setNames(...names);
    if (words) made.setWords(words);
    waiting = bitmaps.flatMap((bitmap, i) => (bitmap ? i : []));
    sent = [];
    space = made;
    rehearsed = false;
    drawn = '';
    back.append(made.canvas);
    invalidate();
  };
  const begin = () =>
    void start().catch(() => {
      if (live) onMissing();
    });
  begin();

  return {
    load(files) {
      const mine = ++loading;
      letGo();
      pile.pictures.length = 0;
      waiting = [];
      sent = [];
      files.forEach((file, i) => {
        if (!file) return;
        void fetch(file)
          .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.statusText))))
          .then((blob) => createImageBitmap(blob, { resizeWidth: PICTURE_SIDE, resizeHeight: PICTURE_SIDE }))
          .then((bitmap) => {
            if (!live || mine !== loading) {
              bitmap.close();
              return;
            }
            bitmaps[i] = bitmap;
            pile.lights[i] = lightOf(bitmap);
            if (!waiting.includes(i)) waiting.push(i);
            invalidate();
          })
          // A picture that does not come is not there.
          .catch(() => undefined);
      });
    },
    paint({ now, dt, reducedMotion, geometry, pointer, scrolled, shown, covered, soon }) {
      still = reducedMotion;
      if (!space) return;
      try {
        if (!space.ready()) return now + ASK_MS;
        if (!rehearsed) {
          rehearsed = true;
          space.rehearse();
        } else if (waiting.length) {
          const [i] = waiting.splice(0, 1);
          const bitmap = bitmaps[i];
          if (bitmap) space.setPicture(i, bitmap);
          sent.push(i);
        } else if (sent.length) {
          space.finishPictures();
          for (const i of sent) pile.pictures[i] ??= still ? -Infinity : pile.time;
          sent = [];
          drawn = '';
        }
      } catch {
        onMissing();
        return;
      }
      const seen = `${pointer.stage.x} ${pointer.stage.y} ${scrolled}`;
      const moved = seen !== input;
      if (moved) {
        input = seen;
        active = now;
      }
      // The pictures go by with the scroll, and a little with the pointer.
      const { x: lookX, y: lookY } = pointer.smoothed;
      const scrolling = dt && !Number.isNaN(was.scrolled) ? (scrolled - was.scrolled) / dt : 0;
      const looking = dt ? Math.hypot(lookX - was.x, lookY - was.y) / dt : 0;
      Object.assign(was, { scrolled, x: lookX, y: lookY });
      const hung = pile.pictures.length > 0 && pile.runs.length > 0;
      if (reducedMotion || !hung) pile.stir.still();
      const stirred =
        !reducedMotion &&
        hung &&
        pile.stir.step(dt, Math.max(quickness(scrolling, ...SCROLLS), LOOKS_MOST * quickness(looking, ...LOOKS)));
      const life = 1 - smoothstep(clamp((now - active - REST_MS) / SETTLE_MS));
      const drifting = !reducedMotion && life > 0;
      if (!reducedMotion) pile.time += dt * life;
      const parting = pointer.on && !reducedMotion ? 1 : 0;
      parts += (parting - parts) * (reducedMotion ? 1 : dampingFactor(dt, 6));

      const { viewport, scale, offsetX, offsetY } = geometry;
      // Frames that come one after the other tell how long one takes. The first after a pause does not (it has no `dt`).
      const verdict = moving && moved && dt ? pace.step(now - at) : null;
      const vast = viewport.width * viewport.height * viewport.dpr ** 2 > VAST;
      const steps = DETAIL.length - (verdict === 'stutters' || vast ? 1 : 2);
      if (verdict && detail < steps) {
        // A step that changes nothing on this screen is none.
        const { density, samples } = DETAIL[detail];
        do detail++;
        while (
          detail < steps &&
          DETAIL[detail].samples === samples &&
          Math.min(density, DETAIL[detail].density) >= viewport.dpr
        );
      }
      const { density: most, samples } = DETAIL[detail];
      const density = Math.min(viewport.dpr, most);
      const alone = !moved && pile.runs.length === 0;
      // The dust alone needs no more frames than this.
      const wait = at + DRIFT_MS - now;
      moving = moved;
      const sending = waiting.length + sent.length > 0;
      if (alone && drifting && wait > 1) return now + wait;
      const picture = `${viewport.width} ${viewport.height} ${density} ${input}`;
      if (alone && !drifting && picture === drawn) return sending ? 'active' : undefined;
      drawn = picture;
      at = now;

      const [x, y] = reducedMotion ? [0, 0] : [pointer.smoothed.x, pointer.smoothed.y];
      FLAKES.forEach(({ x: fromX, y: fromY, size, near }, i) => {
        const down = wrap(fromY + (pile.time * FALLS - scrolled * TRAVELS) * near);
        const across = fromX + 0.012 * Math.sin(pile.time * 0.17 + i * 2);
        const left = across * viewport.width - x * 26 * near;
        const top = down * (viewport.height + 80) - 40 - y * 20 * near;
        flakes[i].style.transform =
          `translate(${left.toFixed(1)}px,${top.toFixed(1)}px) scale(${((size * scale) / 20).toFixed(3)})`;
      });
      back.style.visibility = covered ? 'hidden' : 'visible';
      if (!covered)
        space.draw({
          width: Math.round(viewport.width * density),
          height: Math.round(viewport.height * density),
          pixel: scale * density,
          samples,
          soon,
          time: !moved,
          pile,
          dust: {
            time: pile.time,
            travel: scrolled * TRAVELS,
            look: [-x * LEANS[0], -y * LEANS[1]],
            pointer: [
              ((pointer.stage.x * scale + offsetX) / viewport.width) * 2 - 1,
              1 - ((pointer.stage.y * scale + offsetY) / viewport.height) * 2,
              parts
            ],
            shown
          }
        });
      if (stirred || sending) return 'active';
      return drifting ? driftDemand(now) : undefined;
    },
    dispose() {
      live = false;
      space?.dispose();
      space = null;
      letGo();
      back.remove();
      front.remove();
    }
  };
}
