import './motion-layer.css';

import { useEffect, useRef } from 'react';

import { dampingFactor } from '@/lib/cinematic/easing';

import { createCursor } from './cursor';
import { createPrintHover } from './print-hover';

/** Rows, tabs and pictures stay where they are; only small links give toward the pointer. */
const FIRM = '.gallery-tile,.recording-preview,.project-next,.reactive-stack-row,[role="tab"],.project-section-nav';
const PRINTS = '.gallery-print:not([data-diagram="true"]),.recording-print';
/** The rail of tools runs this much faster for each window height scrolled in a second, up to a limit. */
const RAIL_GAIN = 2.2;
const RAIL_MOST = 9;

/**
 * What the animated version adds to the pages both versions share: the film's pointer, pictures that lift like
 * cloth under it, and the rail of tools that runs with the scroll. The rest is in motion-layer.css.
 */
export default function MotionLayer() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const prints = createPrintHover();
    let pointed: Element | null = null;
    const cursor = createCursor(dot.current, ring.current, {
      // A dialog is above everything else on the page, so the system pointer serves there.
      inScene: (element) => !!element && !element.closest('dialog'),
      leans: (element) => !element.closest(FIRM),
      answers: () => false,
      pointAt(element, clientX, clientY) {
        const frame = element?.closest('button')?.querySelector<HTMLElement>(PRINTS) ?? null;
        if (frame === pointed) {
          if (frame) prints.move({ clientX, clientY });
          return;
        }
        prints.leave();
        pointed = frame;
        const picture = frame?.querySelector('img');
        if (!frame || !picture) return;
        const focus = frame.classList.contains('gallery-print') ? ([0, 0] as const) : undefined;
        prints.enter({ frame, picture, focus }, { clientX, clientY });
      }
    });
    // The pages have white rows and screenshots, where a white pointer would be lost.
    cursor.invert(true);
    root.dataset.pointer = 'film';

    let frame = 0;
    let previous = 0;
    let scrollY = window.scrollY;
    let speed = 0;

    const runRail = (dt: number) => {
      const next = window.scrollY;
      const rate = dt > 0 ? Math.abs(next - scrollY) / dt / window.innerHeight : 0;
      scrollY = next;
      speed += (rate - speed) * dampingFactor(dt, rate > speed ? 12 : 3.5);
      if (speed < 0.01) speed = 0;
      const rail = document.querySelector('.signal-rail');
      const box = rail?.getBoundingClientRect();
      if (!rail || !box || box.bottom < 0 || box.top > window.innerHeight) return;
      for (const animation of rail.getAnimations()) {
        animation.playbackRate = Math.min(RAIL_MOST, 1 + speed * RAIL_GAIN);
      }
    };
    const tick = (now: number) => {
      frame = 0;
      const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
      previous = now;
      const scrolling = window.scrollY !== scrollY;
      // Reads come before the frame's writes, so the browser lays the page out once.
      cursor.scan(window.scrollY, now, scrolling);
      if (scrolling || speed) runRail(dt);
      if (cursor.step(dt, false) || scrolling || speed) wake();
      else previous = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      cursor.move(event);
      wake();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      cursor.press(false);
      wake();
    };
    const onUp = () => {
      cursor.release();
      wake();
    };
    const onLeave = () => {
      cursor.hide();
      wake();
    };
    const passive = { passive: true } as const;
    window.addEventListener('pointermove', onMove, passive);
    window.addEventListener('pointerdown', onDown, passive);
    window.addEventListener('pointerup', onUp, passive);
    window.addEventListener('pointercancel', onUp, passive);
    window.addEventListener('scroll', wake, passive);
    window.addEventListener('blur', onLeave);
    root.addEventListener('pointerleave', onLeave);
    wake();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('blur', onLeave);
      root.removeEventListener('pointerleave', onLeave);
      delete root.dataset.pointer;
      cursor.dispose();
      prints.dispose();
    };
  }, []);

  return (
    <>
      <div ref={dot} className="cin-cursor-dot" aria-hidden="true" />
      <div ref={ring} className="cin-cursor-ring" aria-hidden="true">
        <span className="cin-cursor-label" />
      </div>
    </>
  );
}
