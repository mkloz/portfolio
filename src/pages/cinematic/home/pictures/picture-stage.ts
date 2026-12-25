import type { StageGeometry } from '@/lib/cinematic/types';

import { type CardsRenderer, createCards, type DrawnCard } from './pictures-gl';

/**
 * Where the projects' pictures are drawn: the canvases, the pictures themselves on their way from the network to the
 * graphics card, and how finely they are drawn on this machine.
 */

/** What it costs to draw them, from the best down: the most pixels to a CSS one, and the points a soft one is drawn from. A
 * slow machine steps down while they move, but never under the pixels of an ordinary screen; lying still they are always
 * drawn at the best. */
const DETAIL = [
  { density: 2, samples: 22 },
  { density: 1.5, samples: 18 },
  { density: 1.25, samples: 14 },
  { density: 1.25, samples: 8 }
] as const;
/** Frames of moving pictures, averaged, that take longer than this are slow. */
const SLOW_MS = 21;
const SLOW_AFTER = 12;
/** One frame counts for no more than this: a single long one is something else that held the page up. */
const LONGEST_MS = { moving: 40, drift: 150 } as const;
/** Drift frames this far apart, averaged, mean the machine has no time to spare for them. */
const DRIFT_SLOW_MS = 90;
/** The large files are this wide. */
const SMALL_WIDTH = 560;

export const pictureFile = (picture: string, large: boolean) => `/project-media/${picture}${large ? '' : '-480'}.webp`;

export function createPictureStage(invalidate: () => void) {
  let renderer: CardsRenderer | null = null;
  let hosts: { under: HTMLElement; over: HTMLElement } | null = null;
  /** The pictures asked for, and the ones that came. */
  const asked = new Set<string>();
  const came = new Map<string, ImageBitmap>();
  const since = new Map<string, number>();
  const pace = { at: 0, moving: false, slow: 0, frames: 0, late: 0, drifts: 0 };
  let detail = 0;
  /** The pictures were drawn with fewer pixels than the window has. */
  let rough = false;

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
    attach(under: HTMLElement, over: HTMLElement) {
      hosts = { under, over };
    },
    /** Whether there is something to draw on, now or in a moment. */
    open(): boolean {
      if (renderer || stage.without || !hosts) return !!renderer;
      renderer = createCards(() => {
        stage.close();
        stage.without = true;
        invalidate();
      });
      if (!renderer) {
        stage.without = true;
        return false;
      }
      hosts.under.append(renderer.behind);
      hosts.over.append(renderer.before);
      return true;
    },
    close() {
      renderer?.dispose();
      renderer = null;
      since.clear();
    },
    /** Whether the shaders are ready; asking does not make the browser wait for them. */
    ready: () => renderer?.ready() ?? false,
    /** Asks for a picture, once. They are decoded off the main thread; the large files are for where they show large. */
    want(picture: string, large: boolean) {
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
      if (!renderer) return false;
      for (const [picture, bitmap] of came) {
        if (renderer.has(picture)) continue;
        renderer.setPicture(picture, bitmap);
        since.set(picture, now);
        return true;
      }
      return false;
    },
    has: (picture: string) => renderer?.has(picture) ?? false,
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
        pace.slow += (Math.min(took, LONGEST_MS.moving) - pace.slow) / Math.min(++pace.frames, SLOW_AFTER);
        if (pace.frames >= SLOW_AFTER && pace.slow > SLOW_MS && detail < DETAIL.length - 1) {
          detail++;
          pace.frames = 0;
        }
      } else if (!changed && !pace.moving && !still) {
        pace.late += (Math.min(took, LONGEST_MS.drift) - pace.late) / Math.min(++pace.drifts, SLOW_AFTER);
        if (pace.drifts >= SLOW_AFTER && pace.late > DRIFT_SLOW_MS) {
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
      renderer?.draw(
        {
          width: Math.round(width * ratio),
          height: Math.round(height * ratio),
          scale: scale * ratio,
          offsetX: offsetX * ratio,
          offsetY: offsetY * ratio,
          samples
        },
        behind.sort(far),
        before.sort(far)
      );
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
