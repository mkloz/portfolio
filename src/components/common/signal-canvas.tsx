import { useEffect } from 'react';

/** Rings that are still opening; a visitor who clicks faster than they fade does not pile them up. */
const MOST = 3;

/**
 * A click on a marked control answers with one ring from under the pointer, in the colour the control carries: a
 * project's own, or the site's white. Only with a mouse: a finger hides what is under it, and has the press itself.
 */
export const SignalCanvas = () => {
  useEffect(() => {
    const mouse = window.matchMedia('(hover: hover) and (pointer: fine)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rings: HTMLElement[] = [];

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !mouse.matches || still.matches || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>('[data-signal]');
      if (!control) return;
      const ring = document.createElement('span');
      ring.className = 'press-ring';
      ring.ariaHidden = 'true';
      ring.style.cssText = `left:${event.clientX}px;top:${event.clientY}px;color:${control.dataset.signalColor ?? ''}`;
      ring.addEventListener('animationend', () => {
        rings.splice(rings.indexOf(ring), 1);
        ring.remove();
      });
      rings.push(ring);
      if (rings.length > MOST) rings.shift()?.remove();
      document.body.append(ring);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      for (const ring of rings) ring.remove();
    };
  }, []);

  return null;
};
