import { clamp } from '@/lib/cinematic/easing';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { createViewport, fitStage } from '@/lib/cinematic/stage';
import type { Point, StageGeometry } from '@/lib/cinematic/types';

import { hangKey, hangPicture, type Place } from './hang';
import { createSpaceHost } from './host';
import { onPageScene, pageScene } from './page-scene';
import { Pile } from './pile';
import { createHomePointer, followHomePointer, placeHomePointer } from './pointer';
import { AIR_DISTANCE, airView } from './views';

/** How far the viewer leans with the pointer, in the stage's units: what is far off moves by it. */
const LEANS = [150, 110] as const;
/** What is this far outside the window, in shares of its height, is not drawn. */
const PAST = 0.9;

/** One arrow, for the keys that have one. */
function printArrow(): readonly [HTMLCanvasElement, readonly [number, number]] {
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [344, 184];
  const context = sheet.getContext('2d');
  if (context) {
    context.translate(172, 92);
    context.lineWidth = 15;
    context.beginPath();
    context.moveTo(-40, 40);
    context.lineTo(38, -38);
    context.moveTo(-24, -40);
    context.lineTo(40, -40);
    context.lineTo(40, 24);
    context.stroke();
  }
  return [sheet, [1, 1]];
}

export interface PageSpace {
  /** The pointer moved to this point of the window, or left it. */
  aim(point: Point | null): void;
  /** Reads where the parts of the page are that something hangs beside: before anything in the frame is written. */
  read(): void;
  /** Where the pointer is, -1 to 1 across and down the stage, smoothed. */
  look(dt: number): Point;
  /** Draws a frame; returns when it wants the next one. */
  paint(now: number, dt: number): FrameDemand;
  dispose(): void;
}

/** The film's space, behind a page that scrolls: dust, and what the page hangs beside its parts (page-scene.ts). */
export function createPageSpace(element: HTMLElement, { invalidate }: { readonly invalidate: () => void }): PageSpace {
  const pile = new Pile();
  const pointer = createHomePointer();
  const root = document.documentElement;
  let geometry: StageGeometry;
  const measure = () => {
    geometry = fitStage(createViewport(root.clientWidth, window.innerHeight, devicePixelRatio));
    invalidate();
  };
  measure();
  // Without it the page is as it was: on black.
  const host = createSpaceHost({
    element,
    pile,
    prints: () => ({ names: printArrow() }),
    invalidate,
    onMissing: dispose
  });
  const change = () => {
    host.load(pageScene().pictures);
    invalidate();
  };
  change();
  const release = onPageScene(change);
  window.addEventListener('resize', measure);
  const boxes = new Map<string, DOMRect | undefined>();
  let following = false;
  let gone = false;

  function dispose() {
    if (gone) return;
    gone = true;
    release();
    window.removeEventListener('resize', measure);
    host.dispose();
  }

  return {
    aim(point) {
      if (point) placeHomePointer(pointer, geometry, point);
      else pointer.on = false;
    },
    read() {
      boxes.clear();
      if (gone) return;
      for (const { beside } of pageScene().hanging)
        if (!boxes.has(beside)) boxes.set(beside, document.getElementById(beside)?.getBoundingClientRect());
    },
    look(dt) {
      following = followHomePointer(pointer, dt, false);
      return pointer.smoothed;
    },
    paint(now, dt) {
      if (gone) return following ? 'active' : undefined;
      pile.open(airView(geometry, pointer.smoothed.x * LEANS[0], pointer.smoothed.y * LEANS[1]));
      const { viewport, scale } = geometry;
      pageScene().hanging.forEach(({ beside, at: [across, down], z, turn, picture, size, grown, arrow }, i) => {
        const box = boxes.get(beside);
        if (!box) return;
        // It passes the middle of the window together with its place on the page, and goes slower, being farther off.
        const y = (box.top + down * box.height - viewport.height / 2) / scale;
        const far = 1 - z / AIR_DISTANCE;
        if (Math.abs(y / far) * scale > PAST * viewport.height) return;
        const place: Place = [((across - 0.5) * viewport.width * far) / scale, y, z];
        // It turns a little on its way past.
        const passed = clamp(y / 900, -1, 1);
        const turned = [turn[0] + 0.35 * passed, turn[1], turn[2] - 0.12 * passed] as const;
        if (picture !== undefined && size)
          hangPicture(pile, i, place, turned, {
            shown: 1,
            width: size[0] * far,
            height: size[1] * far,
            picture
          });
        else hangKey(pile, i, place, turned, { shown: 1, size: grown, label: arrow ? 0 : undefined });
      });
      const scrolled = window.scrollY / 1000;
      const demand = host.paint({ now, dt, reducedMotion: false, geometry, pointer, scrolled, shown: 1 });
      return following ? 'active' : demand;
    },
    dispose
  };
}
