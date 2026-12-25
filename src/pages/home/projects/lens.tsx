import { useEffect, useRef } from 'react';

import { dampingFactor } from '@/lib/cinematic/easing';
import { reducedMotion } from '@/lib/media';

/** How fast the ring comes after the pointer, and how fast it opens and closes, per second. */
const FOLLOW = 14;
const OPEN = 11;

/** The project's colour as light, which reads on a dark picture where the colour itself would sink into it. */
const asLight = (hex: string) =>
  `rgb(${[1, 3, 5].map((at) => Math.round(255 * (Number.parseInt(hex.slice(at, at + 2), 16) / 255) ** (1 / 2.2)))})`;

/** A ring that comes after a mouse over the picture it lies on. Nothing runs while the mouse rests. */
export const Lens = ({ color }: { color: string }) => {
  const ringRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    const picture = ring?.parentElement;
    if (!ring || !picture) return;
    const at = { x: 0, y: 0, open: 0 };
    const to = { x: 0, y: 0, open: 0 };
    let frame = 0;
    let previous = 0;

    const step = (now: number) => {
      const dt = Math.min(1 / 30, (now - previous) / 1000);
      previous = now;
      at.x += (to.x - at.x) * dampingFactor(dt, FOLLOW);
      at.y += (to.y - at.y) * dampingFactor(dt, FOLLOW);
      at.open += (to.open - at.open) * dampingFactor(dt, OPEN);
      const settled = Math.hypot(to.x - at.x, to.y - at.y) < 0.1 && Math.abs(to.open - at.open) < 0.002;
      if (settled) Object.assign(at, to);
      ring.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.open})`;
      frame = settled ? 0 : window.requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame) return;
      previous = performance.now();
      frame = window.requestAnimationFrame(step);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || reducedMotion()) return;
      const { left, top } = picture.getBoundingClientRect();
      to.x = event.clientX - left;
      to.y = event.clientY - top;
      // It opens where the mouse came in, and does not fly there from where the mouse left.
      if (!to.open) Object.assign(at, { x: to.x, y: to.y });
      to.open = 1;
      wake();
    };
    const onLeave = () => {
      to.open = 0;
      wake();
    };

    picture.addEventListener('pointermove', onMove, { passive: true });
    picture.addEventListener('pointerleave', onLeave);
    return () => {
      window.cancelAnimationFrame(frame);
      picture.removeEventListener('pointermove', onMove);
      picture.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <span
      ref={ringRef}
      aria-hidden="true"
      style={{ borderColor: asLight(color), transform: 'scale(0)' }}
      className="pointer-events-none absolute -left-[113.5px] -top-[113.5px] z-[2] size-[227px] rounded-full border-[3px] bg-black/8 opacity-90"
    />
  );
};
