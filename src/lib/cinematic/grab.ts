import type { Point } from './types';

/** A press that moves this far, in the window's pixels, is a drag. */
const SLIP = 6;
/** The end of a drag that tells how fast it was let go, in ms. */
const LET_GO_MS = 90;

interface Hands<Held> {
  /** What is under the press, if it can be taken, or null. */
  readonly take: (event: PointerEvent) => Held | null;
  /** It has been drawn this far from where it was taken, in the window's pixels. */
  readonly move: (held: Held, by: Point) => void;
  /** It has been let go, this fast in pixels a second; at no speed when it was held still, or taken away. */
  readonly drop: (held: Held, by: Point, speed: Point) => void;
  /** It was only pressed, and has been let go where it was. */
  readonly press?: (held: Held) => void;
  /** It is out of the hand, whatever came of it; called after the others. */
  readonly end?: (held: Held) => void;
}

/**
 * Things that can be taken with the mouse and drawn about. A press that does not move is still a click, and one that
 * does is none. Returns a way to stop listening.
 */
export function onGrab<Held>({ take, move, drop, press, end }: Hands<Held>): () => void {
  let held: { what: Held; from: Point; trail: (Point & { at: number })[]; drawn: boolean } | null = null;
  const by = (point: Point, from: Point) => ({ x: point.x - from.x, y: point.y - from.y });

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || event.pointerType === 'touch' || held) return;
    const what = take(event);
    if (what === null) return;
    const from = { x: event.clientX, y: event.clientY };
    held = { what, from, trail: [{ ...from, at: event.timeStamp }], drawn: false };
  };
  const onMove = (event: PointerEvent) => {
    if (!held) return;
    const point = { x: event.clientX, y: event.clientY };
    const drawn = by(point, held.from);
    if (!held.drawn && Math.hypot(drawn.x, drawn.y) <= SLIP) return;
    held.drawn = true;
    held.trail.push({ ...point, at: event.timeStamp });
    while (held.trail.length > 2 && event.timeStamp - held.trail[0].at > LET_GO_MS) held.trail.shift();
    move(held.what, drawn);
  };
  /** At this moment, or null when the window took it away. */
  const letGo = (at: number | null) => {
    if (!held) return;
    const { what, from, trail, drawn } = held;
    held = null;
    if (!drawn) {
      if (at !== null) press?.(what);
      end?.(what);
      return;
    }
    const [first, last] = [trail[0], trail[trail.length - 1]];
    const seconds = (last.at - first.at) / 1000;
    const thrown = at !== null && seconds > 0 && at - last.at < LET_GO_MS;
    const way = by(last, first);
    drop(what, by(last, from), thrown ? { x: way.x / seconds, y: way.y / seconds } : { x: 0, y: 0 });
    end?.(what);
  };
  const onUp = (event: PointerEvent) => {
    // The click that follows a drag is not one.
    if (held?.drawn) {
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }));
    }
    letGo(event.timeStamp);
  };
  const onStop = () => letGo(null);
  /** The thing is taken: not the text round it, nor the picture in it. */
  const keep = (event: Event) => {
    if (held) event.preventDefault();
  };
  window.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onStop);
  window.addEventListener('blur', onStop);
  window.addEventListener('mousedown', keep);
  window.addEventListener('dragstart', keep);
  return () => {
    onStop();
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onStop);
    window.removeEventListener('blur', onStop);
    window.removeEventListener('mousedown', keep);
    window.removeEventListener('dragstart', keep);
  };
}
