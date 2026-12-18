/**
 * The reel's pictures under the pointer: the print lifts off its frame and becomes cloth, coming up in full colour,
 * raised under the pointer and swinging the way the pointer moves; it lies back flat when the pointer leaves. One
 * WebGL context serves every row; its canvas moves into whichever picture is pointed at.
 */

import { createDrape, createSheetRenderer, type Drape, type SheetRenderer, stepDrape } from '../sheet-gl';

/** How far the print lifts off its frame, as a share of its shorter side, and how fast it follows, per second. */
const LIFT_INSET = 0.04;
const LIFT_RATE = 7;
const FOLLOW_RATE = 12;

export interface ReelHover {
  /** `width` is the frame's own CSS width, before the stage scales it. */
  enter(frame: HTMLElement, picture: HTMLImageElement, width: number, event: PointerEvent): void;
  move(event: PointerEvent): void;
  leave(): void;
  dispose(): void;
}

export function createReelHover(): ReelHover {
  let renderer: SheetRenderer | null | undefined;
  let frame: HTMLElement | null = null;
  let picture: HTMLImageElement | null = null;
  // The frame's size on screen, and the stage's scale, read once as the pointer arrives.
  let screen = { width: 1, height: 1, scale: 1 };
  let inside = false;
  let lifted = 0;
  let request = 0;
  let previous = 0;
  let drape: Drape = createDrape();
  const point = { u: 0.5, v: 0.5, x: 0, y: 0, eu: 0.5, ev: 0.5 };

  const place = (event: PointerEvent) => {
    if (!frame) return;
    const bounds = frame.getBoundingClientRect();
    const u = (event.clientX - bounds.left) / Math.max(1, bounds.width);
    const v = (event.clientY - bounds.top) / Math.max(1, bounds.height);
    point.u = Math.min(1, Math.max(0, u));
    point.v = Math.min(1, Math.max(0, v));
    point.x = event.clientX;
    point.y = event.clientY;
  };

  const finish = () => {
    cancelAnimationFrame(request);
    request = 0;
    frame?.classList.remove('is-sheet');
    renderer?.canvas.remove();
    frame = null;
    picture = null;
  };

  const tick = (now: number) => {
    request = 0;
    if (!renderer || !frame || !picture) return;
    const seconds = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    lifted += ((inside ? 1 : 0) - lifted) * (1 - Math.exp(-seconds * LIFT_RATE));
    const keep = Math.exp(-seconds * FOLLOW_RATE);
    point.eu = point.eu * keep + point.u * (1 - keep);
    point.ev = point.ev * keep + point.v * (1 - keep);
    // The pointer's own motion swings the cloth; it is twice as lively as a picture travelling its own size.
    stepDrape(drape, point.x, point.y, Math.max(1, Math.min(screen.width, screen.height)) / 2, now, !inside);
    const { width, height, scale } = screen;
    const inset = Math.min(width, height) * LIFT_INSET * lifted;
    // object-fit: cover, top centre, over the whole frame: the print shrinks as one piece as it lifts.
    const fit = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
    const iw = picture.naturalWidth * fit;
    const ih = picture.naturalHeight * fit;
    const left = (width - iw) / 2;
    renderer.draw(
      [
        {
          image: picture,
          x: inset,
          y: inset,
          width: width - inset * 2,
          height: height - inset * 2,
          crop: [-left / iw, 0, width / iw, height / ih],
          flow: drape.flow,
          bend: drape.bend * 0.7 * lifted,
          phase: drape.phase,
          opacity: 1,
          tone: 1,
          saturate: lifted,
          lift: lifted * 0.55,
          liftAt: [point.eu, point.ev],
          radius: 2 * scale * lifted
        }
      ],
      width,
      height
    );
    frame.classList.add('is-sheet');
    if (inside || lifted > 0.003 || drape.bend > 0.002) request = requestAnimationFrame(tick);
    else finish();
  };

  return {
    enter(target, image, ownWidth, event) {
      if (renderer === undefined) {
        renderer = createSheetRenderer();
        renderer?.canvas.classList.add('reel-sheet');
      }
      if (!renderer || !image.complete || !image.naturalWidth || !renderer.ready(image)) return;
      if (frame && frame !== target) {
        // A new picture takes the canvas at once; the last one goes back to its flat self.
        frame.classList.remove('is-sheet');
        lifted = 0;
      }
      frame = target;
      picture = image;
      const bounds = target.getBoundingClientRect();
      screen = { width: bounds.width, height: bounds.height, scale: bounds.width / Math.max(1, ownWidth) };
      inside = true;
      drape = createDrape();
      place(event);
      point.eu = point.u;
      point.ev = point.v;
      const dim = target.querySelector('.reel-dim');
      if (renderer.canvas.parentElement !== target) target.insertBefore(renderer.canvas, dim);
      previous = 0;
      if (!request) request = requestAnimationFrame(tick);
    },
    move(event) {
      if (frame && inside) place(event);
    },
    leave() {
      inside = false;
      if (frame && !request) request = requestAnimationFrame(tick);
    },
    dispose() {
      finish();
      renderer?.dispose();
      renderer = null;
    }
  };
}
