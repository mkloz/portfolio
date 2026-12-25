import { useEffect } from 'react';

const MAGNETIC_STRENGTH = 0.12;

/** What follows a mouse over the page: the point a picture grows from, and the controls that lean towards it. */
export const InteractionLayer = () => {
  useEffect(() => {
    const updateVisibility = () => {
      document.documentElement.dataset.pageVisibility = document.hidden ? 'hidden' : 'visible';
    };
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduceMotion) return () => document.removeEventListener('visibilitychange', updateVisibility);

    const closest = (target: EventTarget | null, selector: string) =>
      target instanceof Element ? target.closest<HTMLElement>(selector) : null;

    const onPointerMove = (event: PointerEvent) => {
      const picture = closest(event.target, '[data-reactive]');
      if (picture) {
        const { left, top, width, height } = picture.getBoundingClientRect();
        picture.style.setProperty('--hover-x', `${((event.clientX - left) / Math.max(width, 1)) * 100}%`);
        picture.style.setProperty('--hover-y', `${((event.clientY - top) / Math.max(height, 1)) * 100}%`);
      }
      const magnet = closest(event.target, '[data-magnetic]');
      if (magnet) {
        const { left, top, width, height } = magnet.getBoundingClientRect();
        magnet.style.setProperty('--magnetic-x', `${(event.clientX - left - width / 2) * MAGNETIC_STRENGTH}px`);
        magnet.style.setProperty('--magnetic-y', `${(event.clientY - top - height / 2) * MAGNETIC_STRENGTH}px`);
      }
    };

    const onPointerOut = (event: PointerEvent) => {
      const magnet = closest(event.target, '[data-magnetic]');
      if (!magnet || magnet === closest(event.relatedTarget, '[data-magnetic]')) return;
      magnet.style.setProperty('--magnetic-x', '0px');
      magnet.style.setProperty('--magnetic-y', '0px');
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  return null;
};
