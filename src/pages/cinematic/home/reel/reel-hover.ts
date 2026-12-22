/**
 * The reel's pictures under the pointer: the print lifts off its frame and comes up in full colour, raised in a
 * soft dome under the pointer, its cloth stirring a little the way the pointer moves; it lies back flat when the
 * pointer leaves. One WebGL context serves every row; its canvas moves into whichever picture is pointed at, once
 * the last one has settled.
 */

import { createSheetRenderer, type SheetRenderer } from '../sheet-gl';

/** How far the print lifts off its frame, as a share of its shorter side, and how fast it follows, per second. */
const LIFT_INSET = 0.04;
const LIFT_RATE = 7;
// Give the shared canvas to the next picture quickly when crossing a row boundary.
const HANDOFF_RATE = 26;
const FOLLOW_RATE = 10;
/**
 * The cloth only stirs: at most this much billow (about 1.5% of the picture's width), reached when the pointer
 * crosses three widths of the picture a second, eased in and out so a flick never whips it.
 */
const MAX_BEND = 0.12;
const SPEED_FOR_FULL = 3;
const BEND_RATE = 4;
const VELOCITY_RATE = 6;
const RIPPLE_RATE = 2.4;
/** Below this the last picture counts as flat, and the next one may take the canvas. */
const SETTLED = 0.03;

export interface ReelHover {
  /** `width` is the frame's own CSS width, before the stage scales it. */
  enter(frame: HTMLElement, picture: HTMLImageElement, width: number, event: PointerEvent): void;
  move(event: PointerEvent): void;
  leave(): void;
  dispose(): void;
}

interface Target {
  readonly frame: HTMLElement;
  readonly picture: HTMLImageElement;
  readonly width: number;
}

export function createReelHover(): ReelHover {
  let renderer: SheetRenderer | null | undefined;
  let frame: HTMLElement | null = null;
  let picture: HTMLImageElement | null = null;
  // A picture pointed at while the last one is still lifted: it takes the canvas once that one lies flat.
  let waiting: Target | null = null;
  // The frame's size on screen, and the stage's scale, read once as the pointer arrives.
  let screen = { width: 1, height: 1, scale: 1 };
  let inside = false;
  let lifted = 0;
  let request = 0;
  let previous = 0;
  const point = { u: 0.5, v: 0.5, x: 0, y: 0, eu: 0.5, ev: 0.5 };
  const cloth = { flow: [0, 1] as [number, number], bend: 0, phase: 0, vx: 0, vy: 0, x: 0, y: 0 };

  const place = (event: PointerEvent) => {
    point.x = event.clientX;
    point.y = event.clientY;
    if (!frame) return;
    const bounds = frame.getBoundingClientRect();
    const u = (event.clientX - bounds.left) / Math.max(1, bounds.width);
    const v = (event.clientY - bounds.top) / Math.max(1, bounds.height);
    point.u = Math.min(1, Math.max(0, u));
    point.v = Math.min(1, Math.max(0, v));
  };

  const finish = () => {
    cancelAnimationFrame(request);
    request = 0;
    frame?.classList.remove('is-sheet');
    renderer?.canvas.remove();
    frame = null;
    picture = null;
  };

  const take = ({ frame: target, picture: image, width: ownWidth }: Target) => {
    if (!renderer) return;
    frame?.classList.remove('is-sheet');
    frame = target;
    picture = image;
    waiting = null;
    const bounds = target.getBoundingClientRect();
    screen = { width: bounds.width, height: bounds.height, scale: bounds.width / Math.max(1, ownWidth) };
    inside = true;
    lifted = 0;
    Object.assign(cloth, { flow: [0, 1], bend: 0, vx: 0, vy: 0, x: point.x, y: point.y });
    const u = (point.x - bounds.left) / Math.max(1, bounds.width);
    const v = (point.y - bounds.top) / Math.max(1, bounds.height);
    point.u = point.eu = Math.min(1, Math.max(0, u));
    point.v = point.ev = Math.min(1, Math.max(0, v));
    const dim = target.querySelector('.reel-dim');
    if (renderer.canvas.parentElement !== target) target.insertBefore(renderer.canvas, dim);
    previous = 0;
  };

  const tick = (now: number) => {
    request = 0;
    if (waiting && (!frame || lifted <= SETTLED)) take(waiting);
    if (!renderer || !frame || !picture) return;
    const seconds = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    const rate = waiting ? HANDOFF_RATE : LIFT_RATE;
    lifted += ((inside ? 1 : 0) - lifted) * (1 - Math.exp(-seconds * rate));
    const keep = Math.exp(-seconds * FOLLOW_RATE);
    point.eu = point.eu * keep + point.u * (1 - keep);
    point.ev = point.ev * keep + point.v * (1 - keep);
    // The pointer's speed, smoothed, stirs the cloth; it settles as soon as the pointer rests.
    if (seconds > 0) {
      const smooth = 1 - Math.exp(-seconds * VELOCITY_RATE);
      cloth.vx += ((point.x - cloth.x) / seconds - cloth.vx) * smooth;
      cloth.vy += ((point.y - cloth.y) / seconds - cloth.vy) * smooth;
      const speed = Math.hypot(cloth.vx, cloth.vy);
      if (speed > 1) cloth.flow = [cloth.vx / speed, cloth.vy / speed];
      const target = inside ? Math.min(1, speed / Math.max(1, screen.width) / SPEED_FOR_FULL) * MAX_BEND : 0;
      cloth.bend += (target - cloth.bend) * (1 - Math.exp(-seconds * BEND_RATE));
      if (cloth.bend < 0.001 && target === 0) cloth.bend = 0;
      cloth.phase += seconds * RIPPLE_RATE;
    }
    cloth.x = point.x;
    cloth.y = point.y;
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
          flow: cloth.flow,
          bend: cloth.bend * lifted,
          phase: cloth.phase,
          opacity: 1,
          tone: 1,
          saturate: lifted,
          lift: lifted * 0.5,
          liftAt: [point.eu, point.ev],
          radius: 2 * scale * lifted,
          depth: 1400
        }
      ],
      width,
      height
    );
    frame.classList.add('is-sheet');
    if (inside || waiting || lifted > 0.003) request = requestAnimationFrame(tick);
    else finish();
  };

  const wake = () => {
    if (!request) request = requestAnimationFrame(tick);
  };

  return {
    enter(target, image, ownWidth, event) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (renderer === undefined) {
        renderer = createSheetRenderer();
        renderer?.canvas.classList.add('reel-sheet');
      }
      if (!renderer || !image.complete || !image.naturalWidth || !renderer.ready(image)) {
        target.classList.add('is-flat');
        return;
      }
      target.classList.remove('is-flat');
      point.x = event.clientX;
      point.y = event.clientY;
      const next = { frame: target, picture: image, width: ownWidth };
      if (frame === target) {
        waiting = null;
        inside = true;
      } else if (frame && lifted > SETTLED) {
        // The last picture lies back down first, so two never change at once.
        waiting = next;
        inside = false;
      } else {
        take(next);
      }
      wake();
    },
    move(event) {
      if (waiting) {
        // Only where the pointer is: the dome stays on the picture that is lying down.
        point.x = event.clientX;
        point.y = event.clientY;
      } else if (frame && inside) place(event);
    },
    leave() {
      inside = false;
      waiting = null;
      if (frame) wake();
    },
    dispose() {
      finish();
      renderer?.dispose();
      renderer = null;
    }
  };
}
