/**
 * The animated version's pictures under the pointer, in the reel and on a project's page: the print lifts off its
 * frame and comes up in full colour, raised in a soft dome under the pointer, its cloth stirring a little the way the
 * pointer moves; it lies back flat when the pointer leaves. One WebGL context serves every picture; its canvas moves
 * into whichever one is pointed at. A frame holds the canvas as `.print-sheet` and carries `is-sheet` while the
 * canvas stands in for the flat picture.
 */

import './print-hover.css';

import { createSheetRenderer, type SheetRenderer } from './sheet-gl';

/** How far the print lifts off its frame, as a share of its shorter side, and how fast it follows, per second. */
const LIFT_INSET = 0.04;
const LIFT_RATE = 10;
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
/**
 * Up to here the print has hardly left its frame, so the canvas fades over the flat picture instead of replacing it
 * in one frame: the two are drawn by different means and never match to the pixel.
 */
const FLAT = 0.08;
/** A picture left for another lies down by itself, as the canvas has already gone. */
const LET_GO_MS = 260;
const TOP_MIDDLE = [0.5, 0] as const;
type Position = Pick<PointerEvent, 'clientX' | 'clientY'>;

/** What a picture had when another took the canvas from it, for its flat copy to lie down from. */
interface LetGo {
  /** How far it was lifted and in colour, 0 to 1. */
  readonly amount: number;
  /** The flat copy's `scale` at that lift. */
  readonly scale: string;
  readonly timing: KeyframeAnimationOptions;
}

export interface Print {
  readonly frame: HTMLElement;
  readonly picture: HTMLImageElement;
  /** Which part `object-fit: cover` keeps, 0 to 1 across and down; the top middle when left out. */
  readonly focus?: readonly [number, number];
  /** The canvas goes in before this child of the frame, or last. */
  readonly before?: Element | null;
  readonly onLetGo?: (state: LetGo) => void;
}

export interface PrintHover {
  /** True when the canvas owns the colour reveal. Otherwise the flat picture handles it. */
  enter(print: Print, event: Position): boolean;
  move(event: Position): void;
  leave(): void;
  dispose(): void;
}

export function createPrintHover(): PrintHover {
  let renderer: SheetRenderer | null | undefined;
  let print: Print | null = null;
  // Use the unrotated aspect ratio even if the pointer arrives partway through a turn.
  let screen = { width: 1, height: 1, scale: 1 };
  let inside = false;
  let lifted = 0;
  let request = 0;
  let previous = 0;
  const point = { u: 0.5, v: 0.5, x: 0, y: 0, eu: 0.5, ev: 0.5 };
  const cloth = { flow: [0, 1] as [number, number], bend: 0, phase: 0, vx: 0, vy: 0, x: 0, y: 0 };

  const place = (event: Position) => {
    point.x = event.clientX;
    point.y = event.clientY;
    if (!print) return;
    const bounds = print.frame.getBoundingClientRect();
    const u = (event.clientX - bounds.left) / Math.max(1, bounds.width);
    const v = (event.clientY - bounds.top) / Math.max(1, bounds.height);
    point.u = Math.min(1, Math.max(0, u));
    point.v = Math.min(1, Math.max(0, v));
  };

  /** Lay down the picture the canvas is leaving: its own layers take over from the lift and colour it had. */
  const letGo = () => {
    if (!print || lifted <= FLAT) return;
    const inset = Math.min(screen.width, screen.height) * LIFT_INSET * lifted;
    print.onLetGo?.({
      amount: lifted,
      scale: `${1 - (2 * inset) / screen.width} ${1 - (2 * inset) / screen.height}`,
      timing: { duration: LET_GO_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    });
  };

  const finish = () => {
    cancelAnimationFrame(request);
    request = 0;
    print?.frame.classList.remove('is-sheet');
    renderer?.canvas.remove();
    print = null;
  };

  const take = (next: Print) => {
    if (!renderer) return;
    letGo();
    print?.frame.classList.remove('is-sheet');
    print = next;
    const target = next.frame;
    const bounds = target.getBoundingClientRect();
    const scale = bounds.width / Math.max(1, target.offsetWidth);
    screen = { width: bounds.width, height: target.offsetHeight * scale, scale };
    inside = true;
    lifted = 0;
    Object.assign(cloth, { flow: [0, 1], bend: 0, vx: 0, vy: 0, x: point.x, y: point.y });
    const u = (point.x - bounds.left) / Math.max(1, bounds.width);
    const v = (point.y - bounds.top) / Math.max(1, bounds.height);
    point.u = point.eu = Math.min(1, Math.max(0, u));
    point.v = point.ev = Math.min(1, Math.max(0, v));
    renderer.canvas.style.opacity = '0';
    if (renderer.canvas.parentElement !== target) target.insertBefore(renderer.canvas, next.before ?? null);
    previous = 0;
  };

  const tick = (now: number) => {
    request = 0;
    if (!renderer || !print) return;
    const { frame, picture, focus = TOP_MIDDLE } = print;
    const seconds = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    const rate = inside ? LIFT_RATE : 17;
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
    // object-fit: cover over the whole frame: the print shrinks as one piece as it lifts.
    const fit = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
    const iw = picture.naturalWidth * fit;
    const ih = picture.naturalHeight * fit;
    renderer.draw(
      [
        {
          image: picture,
          x: inset,
          y: inset,
          width: width - inset * 2,
          height: height - inset * 2,
          crop: [((iw - width) * focus[0]) / iw, ((ih - height) * focus[1]) / ih, width / iw, height / ih],
          flow: cloth.flow,
          bend: cloth.bend * lifted,
          phase: cloth.phase,
          opacity: 1,
          tone: 0,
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
    const over = Math.min(1, lifted / FLAT);
    renderer.canvas.style.opacity = over.toFixed(3);
    frame.classList.toggle('is-sheet', over === 1);
    const resting =
      lifted > 0.999 && cloth.bend < 0.001 && Math.abs(point.eu - point.u) + Math.abs(point.ev - point.v) < 0.001;
    if (!inside && lifted < 0.003) finish();
    else if (!resting || !inside) request = requestAnimationFrame(tick);
    else previous = 0;
  };

  const wake = () => {
    if (!request) request = requestAnimationFrame(tick);
  };

  return {
    enter(next, event) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      if (renderer === undefined) {
        renderer = createSheetRenderer();
        renderer?.canvas.classList.add('print-sheet');
      }
      const { picture } = next;
      if (!renderer || !picture.complete || !picture.naturalWidth || !renderer.ready(picture)) {
        return false;
      }
      point.x = event.clientX;
      point.y = event.clientY;
      if (print?.frame === next.frame) {
        inside = true;
        place(event);
      } else take(next);
      wake();
      return true;
    },
    move(event) {
      if (print && inside) {
        place(event);
        wake();
      }
    },
    leave() {
      inside = false;
      if (print) wake();
    },
    dispose() {
      finish();
      renderer?.dispose();
      renderer = null;
    }
  };
}
