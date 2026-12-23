import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react';

type Point = { x: number; y: number };
type Position = Point & { scale: number };
const origin = { x: 0, y: 0, scale: 1 };
const levels = [1, 1.5, 2, 3, 4];
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const center = ([a, b]: Point[]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function useGalleryZoom() {
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [position, setPosition] = useState(origin);
  const current = useRef(origin);
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<Point | null>(null);
  const lastTap = useRef<(Point & { time: number }) | null>(null);
  const [dragging, setDragging] = useState(false);
  const [swipe, setSwipe] = useState(0);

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
    setPosition(value);
  };

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => update(current.current));
    if (stage.current) observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  const reset = () => {
    pointers.current.clear();
    start.current = lastTap.current = null;
    current.current = origin;
    setPosition(origin);
    setSwipe(0);
    setDragging(false);
  };

  // Keep the pixel under the pointer (or between the fingers) stationary.
  const zoom = (value: number, from?: Point, to = from) => {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    const prev = current.current;
    const scale = Math.max(1, Math.min(value, 4));
    const factor = scale / prev.scale;
    const dx = from ? from.x - rect.left - rect.width / 2 : 0;
    const dy = from ? from.y - rect.top - rect.height / 2 : 0;
    update({
      x: prev.x * factor + dx * (1 - factor) + (to && from ? to.x - from.x : 0),
      y: prev.y * factor + dy * (1 - factor) + (to && from ? to.y - from.y : 0),
      scale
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
    start.current = points.size === 1 ? point : null;
    if (points.size === 2) lastTap.current = null;
    setSwipe(0);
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
    } else if (current.current.scale > 1) {
      pan(point.x - previous.x, point.y - previous.y);
    } else if (start.current) setSwipe(clamp((point.x - start.current.x) * 0.5, 100));
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const points = pointers.current;
    if (!points.delete(event.pointerId) || points.size) return;
    setDragging(false);
    setSwipe(0);
    const first = start.current;
    start.current = null;
    if (!first || event.type === 'pointercancel') return;
    const point = { x: event.clientX, y: event.clientY };
    const dx = point.x - first.x;
    const dy = point.y - first.y;
    if (event.pointerType === 'touch' && current.current.scale === 1 && dy > Math.max(88, Math.abs(dx) * 1.7))
      return 'close';
    if (current.current.scale === 1 && Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.35)) {
      return dx > 0 ? -1 : 1;
    }
    if (distance(first, point) > 9) return;
    const time = performance.now();
    const last = lastTap.current;
    const repeated = last && time - last.time < 310 && distance(last, point) < 30;
    if (event.pointerType === 'mouse' ? !repeated : repeated) zoom(current.current.scale > 1 ? 1 : 2, point);
    lastTap.current = repeated ? null : { ...point, time };
  };
  return {
    stage,
    image,
    reset,
    zoomIn,
    zoomOut,
    pan,
    dragging,
    scale: position.scale,
    transform: `translate3d(${position.x + swipe}px, ${position.y}px, 0) scale(${position.scale})`,
    wheel,
    down,
    move,
    up
  };
}
