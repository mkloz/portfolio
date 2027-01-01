import { createPace } from '@/lib/cinematic/pace';
import type { StageGeometry } from '@/lib/cinematic/types';

import { style } from '../frame-dom';
import { type CardsRenderer, type CardsView, createCards, type DrawnCard, reachOf } from './pictures-gl';

/**
 * Where the projects' pictures are drawn: the canvases, the pictures themselves on their way from the network to the
 * graphics card, and how finely they are drawn on this machine.
 */

/** What it costs to draw them, from the best down: the most pixels to a CSS one, and the points a soft one is drawn from. A
 * machine that does not keep up with its screen steps down while they move, to the last one only where movement stutters,
 * and never under the pixels of an ordinary screen; lying still they are always drawn at the best. */
const DETAIL = [
  { density: 2, samples: 22 },
  { density: 1.5, samples: 18 },
  { density: 1.25, samples: 14 },
  { density: 1.25, samples: 8 }
] as const;
/** So many frames are looked at together. */
const LOOKED_AT = 12;
/** Drift frames this far apart, averaged, mean the machine has no time to spare for them. One counts for no more than
 * `DRIFT_LONGEST_MS`. */
const DRIFT_SLOW_MS = 90;
const DRIFT_LONGEST_MS = 150;
/** The canvas over the letters is no larger than what came on it so far needs, in steps of so many pixels. */
const GROWS = 256;
/** The large files are this wide. */
const SMALL_WIDTH = 560;

export const pictureFile = (picture: string, large: boolean) => `/project-media/${picture}${large ? '' : '-480'}.webp`;

export function createPictureStage(invalidate: () => void) {
  /** Under the letters, and over them. Each has a canvas of its own: one canvas copied to the other in every frame would
   * hold up the graphics card longer than all the pictures take. */
  let under: CardsRenderer | null = null;
  let over: CardsRenderer | null = null;
  let hosts: { under: HTMLElement; over: HTMLElement } | null = null;
  /** The pictures asked for, those of them that go over the letters, and the ones that came. */
  const asked = new Set<string>();
  const inFront = new Set<string>();
  const came = new Map<string, ImageBitmap>();
  const since = new Map<string, number>();
  const pace = { at: 0, moving: false, late: 0, drifts: 0, ...createPace(LOOKED_AT) };
  let detail = 0;
  /** The pictures were drawn with fewer pixels than the window has. */
  let rough = false;

  /** Canvases that nothing was drawn on yet. */
  const fresh = new WeakSet<HTMLCanvasElement>();

  /** Draws pictures on a canvas that covers them, or the `whole` window. It takes the browser about 3 ms to make a canvas
   * another size, half the time there is for a frame, so it is made as seldom as can be and never smaller. */
  const drawOn = ({ canvas, draw }: CardsRenderer, view: CardsView, cards: DrawnCard[], whole: boolean) => {
    let [left, top, right, bottom] = [view.width, view.height, 0, 0];
    for (const card of cards) {
      const reach = reachOf(card, view.scale) * view.scale;
      const x = view.offsetX + card.place.x * view.scale;
      const y = view.offsetY + card.place.y * view.scale;
      left = Math.min(left, x - reach);
      right = Math.max(right, x + reach);
      top = Math.min(top, y - reach);
      bottom = Math.max(bottom, y + reach);
    }
    left = Math.max(0, Math.floor(left));
    top = Math.max(0, Math.floor(top));
    const seen = right > left && bottom > top;
    style(canvas, 'visibility', seen ? 'inherit' : 'hidden');
    if (!seen) return;
    const [width, height] = [
      [left, right, view.width, canvas.width],
      [top, bottom, view.height, canvas.height]
    ].map(([from, to, most, had]) => {
      const needs = whole ? most : Math.min(most, Math.ceil((Math.min(most, to) - from) / GROWS) * GROWS);
      return had <= most && !fresh.has(canvas) ? Math.max(had, needs) : needs;
    });
    fresh.delete(canvas);
    // Nor does it go past the window.
    left = Math.min(left, view.width - width);
    top = Math.min(top, view.height - height);
    style(canvas, 'width', `${width / view.ratio}px`);
    style(canvas, 'height', `${height / view.ratio}px`);
    style(canvas, 'transform', `translate(${left / view.ratio}px,${top / view.ratio}px)`);
    draw({ ...view, width, height, offsetX: view.offsetX - left, offsetY: view.offsetY - top }, cards);
  };

  const stage = {
    /** WebGL is not to be had, or was taken away. */
    without: false,
    /** Too slow even at the least detail: the pictures still answer the visitor, but do not sway. */
    calm: false,
    /** When it was drawn last. */
    get at() {
      return pace.at;
    },
    get detail() {
      return detail;
    },
    /** They were drawn for speed, and can be drawn again for good once they lie still. */
    get rough() {
      return rough;
    },
    attach(behind: HTMLElement, before: HTMLElement) {
      hosts = { under: behind, over: before };
    },
    /** Whether there is something to draw on, now or in a moment. */
    open(): boolean {
      if (under || stage.without || !hosts) return !!under;
      const lost = () => {
        stage.close();
        stage.without = true;
        invalidate();
      };
      under = createCards(lost);
      over = under && createCards(lost);
      if (!under || !over) {
        lost();
        return false;
      }
      fresh.add(under.canvas).add(over.canvas);
      hosts.under.append(under.canvas);
      hosts.over.append(over.canvas);
      return true;
    },
    close() {
      under?.dispose();
      over?.dispose();
      under = over = null;
      since.clear();
    },
    /** Whether the shaders are ready; asking does not make the browser wait for them. */
    ready: () => !!under?.ready() && !!over?.ready(),
    /** Asks for a picture, once, which may go over the letters. They are decoded off the main thread; the large files are
     * for where they show large. */
    want(picture: string, large: boolean, front = false) {
      if (front) inFront.add(picture);
      if (asked.has(picture)) return;
      asked.add(picture);
      void fetch(pictureFile(picture, large))
        .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.statusText))))
        .then((blob) => createImageBitmap(blob))
        .then((bitmap) => {
          if (!asked.has(picture)) bitmap.close();
          else came.set(picture, bitmap);
          invalidate();
        })
        // A picture that does not come is a card that is not there.
        .catch(() => undefined);
    },
    large: (width: number, { scale, viewport }: StageGeometry) => width * scale * viewport.dpr > SMALL_WIDTH,
    /** Hands one picture to the graphics card, which takes it a moment; returns whether there was one. */
    hand(now: number): boolean {
      for (const [picture, bitmap] of came) {
        const waits = [under, inFront.has(picture) ? over : null].find((renderer) => renderer?.has(picture) === false);
        if (!waits) continue;
        waits.setPicture(picture, bitmap);
        if (stage.has(picture)) since.set(picture, now);
        return true;
      }
      return false;
    },
    has: (picture: string) => !!under?.has(picture) && (!inFront.has(picture) || !!over?.has(picture)),
    /** When it was first there to be drawn. */
    since: (picture: string) => since.get(picture) ?? Infinity,
    /** Draws them, from the far one to the near one; `changed` when more than their drift has moved them, and `still`
     * when nothing does, not even that. */
    draw(
      now: number,
      changed: boolean,
      { scale, offsetX, offsetY, viewport: { width, height, dpr } }: StageGeometry,
      behind: DrawnCard[],
      before: DrawnCard[],
      still = false
    ) {
      const took = now - pace.at;
      if (changed && pace.moving) {
        // Two frames of movement in a row: the time between them is what a frame costs here.
        const verdict = pace.step(took);
        if (verdict && detail < DETAIL.length - (verdict === 'stutters' ? 1 : 2)) detail++;
      } else if (!changed && !pace.moving && !still) {
        pace.late += (Math.min(took, DRIFT_LONGEST_MS) - pace.late) / Math.min(++pace.drifts, LOOKED_AT);
        if (pace.drifts >= LOOKED_AT && pace.late > DRIFT_SLOW_MS) {
          pace.drifts = 0;
          if (detail < DETAIL.length - 1) detail++;
          else stage.calm = true;
        }
      }
      pace.moving = changed;
      pace.at = now;
      const { density, samples } = DETAIL[still ? 0 : detail];
      const ratio = Math.min(dpr, density);
      rough = ratio < Math.min(dpr, DETAIL[0].density);
      const far = (a: DrawnCard, b: DrawnCard) => a.place.z - b.place.z;
      const view = {
        width: Math.round(width * ratio),
        height: Math.round(height * ratio),
        ratio,
        scale: scale * ratio,
        offsetX: offsetX * ratio,
        offsetY: offsetY * ratio,
        samples
      };
      if (under) drawOn(under, view, behind.sort(far), true);
      if (over) drawOn(over, view, before.sort(far), false);
    },
    /** Nothing is on it: the next movement is not a slow frame. */
    rest() {
      pace.moving = false;
    },
    dispose() {
      stage.close();
      for (const bitmap of came.values()) bitmap.close();
      came.clear();
      asked.clear();
    }
  };
  return stage;
}
