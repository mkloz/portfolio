import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react';

import { type Motion, REST, springAt, springPath } from './spring';

type Point = { x: number; y: number };
type Position = Point & { scale: number };
const origin = { x: 0, y: 0, scale: 1 };
const levels = [1, 1.5, 2, 3, 4];
/** How quickly a picture let go of, or called up by a key, comes to rest. */
const STIFFNESS = 13;
/** Between one picture and the next, as a share of the stage. */
const GAP = 0.06;
/** A picture is let go into the next one if, going on as it was, it would pass this share of the stage. */
const CARRY_PAST = 0.26;
const LOOK_AHEAD_S = 0.14;
/** A finger must pull down this far, or flick, to put the picture back on the page. */
const PULL_PAST = 110;
const FLICK = 700;

const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const center = ([a, b]: Point[]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The open picture under a mouse, a finger or two, and the keys. It zooms toward the point it is asked at; unzoomed,
 * a drag carries it sideways with its neighbours beside it, and it goes on with the speed it was let go at, to the
 * next one or back. Everything between two renders is written to the elements directly.
 */
export function useGalleryStage(neighbours: boolean) {
  const stage = useRef<HTMLDivElement>(null);
  /** Holds the picture and its neighbours, side by side. */
  const strip = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [scale, setScale] = useState(1);
  const [dragging, setDragging] = useState(false);
  const current = useRef<Position>(origin);
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<(Point & { axis?: 'x' | 'y'; base: number; touch: boolean }) | null>(null);
  const trail = useRef<(Point & { time: number })[]>([]);
  const lastTap = useRef<(Point & { time: number }) | null>(null);
  /** Where the strip is: at rest or held, or on its way since an animation began. */
  const carried = useRef<{ from: Motion; way?: Animation }>({ from: REST });

  const span = () => (stage.current?.clientWidth ?? 0) * (1 + GAP);
  const stripNow = (): Motion => {
    const { from, way } = carried.current;
    return way ? springAt(from, Number(way.currentTime ?? 0) / 1000, STIFFNESS) : from;
  };
  const hold = (x: number, v = 0) => {
    carried.current.way?.cancel();
    carried.current = { from: { x, v } };
    if (strip.current) strip.current.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
  };
  /** Lets the strip run to rest from a place and a speed. */
  const release = (from: Motion) => {
    hold(0);
    if (!strip.current || still() || (Math.abs(from.x) < 0.5 && Math.abs(from.v) < 20)) return;
    const { path, duration } = springPath(from, STIFFNESS);
    const way = strip.current.animate(
      path.map((x) => ({ transform: `translate3d(${x}px, 0, 0)` })),
      { duration }
    );
    carried.current = { from, way };
    way.onfinish = () => {
      if (carried.current.way === way) carried.current = { from: REST };
    };
  };
  /** Another picture has taken the middle, this many places on: the strip carries on from where it was. */
  const carry = (places: number) => {
    const { x, v } = stripNow();
    // Keys pressed faster than a picture travels still leave one in sight.
    release({ x: clamp(x + places * span(), span() * 1.8), v });
  };

  const draw = (transform: string) => {
    if (image.current) image.current.style.transform = transform;
  };
  const update = (next: Position) => {
    const element = image.current;
    if (!element?.naturalWidth) return;
    const { clientWidth: width, clientHeight: height, naturalWidth, naturalHeight } = element;
    // Bound the pan against the fitted photograph, excluding the letterboxing.
    const fit = Math.min(width / naturalWidth, height / naturalHeight) * next.scale;
    const value = {
      x: clamp(next.x, Math.max(0, (naturalWidth * fit - width) / 2)),
      y: clamp(next.y, Math.max(0, (naturalHeight * fit - height) / 2)),
      scale: next.scale
    };
    current.current = value;
    draw(value.scale === 1 ? '' : `translate3d(${value.x}px, ${value.y}px, 0) scale(${value.scale})`);
    setScale(value.scale);
  };

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      if (current.current.scale > 1) update(current.current);
    });
    if (stage.current) observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  const pull = (amount: number) => stage.current?.closest('dialog')?.style.setProperty('--pull', amount.toFixed(3));

  const reset = () => {
    pointers.current.clear();
    start.current = lastTap.current = null;
    current.current = origin;
    draw('');
    pull(0);
    setScale(1);
    setDragging(false);
  };

  // Keep the pixel under the pointer (or between the fingers) stationary.
  const zoom = (value: number, from?: Point, to = from) => {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    const prev = current.current;
    const next = Math.max(1, Math.min(value, 4));
    const factor = next / prev.scale;
    const dx = from ? from.x - rect.left - rect.width / 2 : 0;
    const dy = from ? from.y - rect.top - rect.height / 2 : 0;
    update({
      x: prev.x * factor + dx * (1 - factor) + (to && from ? to.x - from.x : 0),
      y: prev.y * factor + dy * (1 - factor) + (to && from ? to.y - from.y : 0),
      scale: next
    });
  };
  const wheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || !event.deltaY) return;
    const amount = event.deltaMode ? event.deltaY * 16 : event.deltaY;
    zoom(current.current.scale * Math.exp(-clamp(amount, 160) * 0.0025), { x: event.clientX, y: event.clientY });
  };
  const pan = (dx: number, dy: number) => {
    const p = current.current;
    update({ ...p, x: p.x + dx, y: p.y + dy });
  };
  const zoomIn = () => zoom(levels.find((n) => n > current.current.scale + 0.01) ?? 4);
  const zoomOut = () => zoom([...levels].reverse().find((n) => n < current.current.scale - 0.01) ?? 1);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    const points = pointers.current;
    if (event.button !== 0 || points.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    points.set(event.pointerId, point);
    if (points.size === 1) {
      // Taken hold of on its way, the picture stops under the finger.
      const { x } = stripNow();
      if (carried.current.way) hold(x);
      start.current = { ...point, base: x, touch: event.pointerType === 'touch', axis: x ? 'x' : undefined };
      trail.current = [{ ...point, time: event.timeStamp }];
    } else {
      start.current = lastTap.current = null;
      hold(0);
      draw('');
      pull(0);
    }
    setDragging(true);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const points = pointers.current;
    const previous = points.get(event.pointerId);
    if (!previous) return;
    const before = [...points.values()];
    const point = { x: event.clientX, y: event.clientY };
    points.set(event.pointerId, point);
    if (points.size === 2) {
      const after = [...points.values()];
      const ratio = distance(after[0], after[1]) / Math.max(1, distance(before[0], before[1]));
      zoom(current.current.scale * ratio, center(before), center(after));
      return;
    }
    if (current.current.scale > 1) {
      pan(point.x - previous.x, point.y - previous.y);
      return;
    }
    const first = start.current;
    if (!first) return;
    trail.current = [
      ...trail.current.filter(({ time }) => event.timeStamp - time < 90),
      { ...point, time: event.timeStamp }
    ];
    const dx = point.x - first.x;
    const dy = point.y - first.y;
    if (!first.axis) {
      if (distance(first, point) < 7) return;
      first.axis = first.touch && Math.abs(dy) > Math.abs(dx) * 1.2 ? 'y' : 'x';
    }
    // A picture on its own only gives a little.
    if (first.axis === 'x') hold(first.base + (neighbours ? dx : dx / 5));
    else if (!still()) {
      // Pulled down, the picture comes away from the dark; pushed up, it hardly gives.
      const y = dy > 0 ? dy : dy / 6;
      const away = Math.max(0, Math.min(1, dy / 420));
      draw(`translate3d(${dx * 0.7}px, ${y}px, 0) scale(${1 - away * 0.22})`);
      pull(away);
    }
  };
  /** What a gesture asked for: a step to a neighbour, the picture put back on the page, or nothing more. */
  const up = (event: PointerEvent<HTMLDivElement>): -1 | 1 | 'close' | undefined => {
    const points = pointers.current;
    if (!points.delete(event.pointerId) || points.size) return;
    setDragging(false);
    const first = start.current;
    start.current = null;
    const lost = event.type === 'pointercancel';
    if (!first) return;
    const point = { x: event.clientX, y: event.clientY };
    const oldest = trail.current[0];
    const seconds = Math.max(0.016, (event.timeStamp - (oldest?.time ?? 0)) / 1000);
    const speed = oldest ? { x: (point.x - oldest.x) / seconds, y: (point.y - oldest.y) / seconds } : { x: 0, y: 0 };
    if (first.axis === 'y') {
      const dy = point.y - first.y;
      if (!lost && (dy > PULL_PAST || (dy > 24 && speed.y > FLICK))) return 'close';
      draw('');
      pull(0);
      return;
    }
    if (first.axis === 'x') {
      const { x } = stripNow();
      const reach = x + speed.x * LOOK_AHEAD_S;
      if (neighbours && !lost && Math.abs(reach) > span() * CARRY_PAST && reach * x >= 0) {
        hold(x, speed.x);
        return reach > 0 ? -1 : 1;
      }
      release({ x, v: neighbours ? speed.x : 0 });
      return;
    }
    if (lost) return;
    const time = performance.now();
    const last = lastTap.current;
    const repeated = last && time - last.time < 310 && distance(last, point) < 30;
    if (event.pointerType === 'mouse' ? !repeated : repeated) zoom(current.current.scale > 1 ? 1 : 2, point);
    lastTap.current = repeated ? null : { ...point, time };
  };
  return { stage, strip, image, reset, carry, release, zoomIn, zoomOut, pan, dragging, scale, wheel, down, move, up };
}
