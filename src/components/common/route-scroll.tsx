import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

import { keepPlaces, notePlace, placeOf } from '@/experience/places';
import { reducedMotion } from '@/lib/media';

/** Opens a page at its top or at the place its address names, and on the way back where the visitor left it. */
export const RouteScroll = () => {
  const location = useLocation();
  const back = useNavigationType() === 'POP';
  const seen = useRef(location);

  useLayoutEffect(() => {
    // The browser would do it before the page is there.
    window.history.scrollRestoration = 'manual';
    const note = () => {
      // The address changes a moment before the page, which may be scrolled to its top by then.
      if ((window.history.state?.key ?? 'default') === location.key) notePlace(location.key);
    };
    const leave = () => {
      note();
      keepPlaces();
    };
    window.addEventListener('scroll', note, { passive: true });
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('scroll', note);
      window.removeEventListener('pagehide', leave);
    };
  }, [location.key]);

  useLayoutEffect(() => {
    const { pathname, search, hash, key } = location;
    const before = seen.current;
    seen.current = location;
    // Another picture in the gallery is another address and the same place. A link pressed again leads there again.
    if (before.pathname === pathname && before.hash === hash && before.search !== search) return;

    // A step the browser took by itself to a hash on the page looks like a way back, but has nothing of the router's.
    const left = back && window.history.state ? placeOf(key) : undefined;
    // A link's own transition moves the page while the old one is still in view.
    if (left === undefined && document.documentElement.dataset.viewTransition === 'route') return;
    const frame = window.requestAnimationFrame(() => {
      if (left !== undefined) {
        window.scrollTo({ top: left, left: 0, behavior: 'instant' });
        return;
      }
      // Not every hash is a place on the page; one may only say what to show there.
      const place = hash ? document.getElementById(hash.slice(1)) : null;
      if (place) place.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      else window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frame);
    // The way here belongs to the location, and is read with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  return null;
};
