import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

export const useRouteScroll = (routeIdentity?: string) => {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.documentElement.dataset.viewTransition === 'route') return;
    const frame = window.requestAnimationFrame(() => {
      // Not every hash is a place on the page; one may only say what to show there.
      const place = hash ? document.getElementById(hash.slice(1)) : null;
      if (place) place.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      else window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [hash, pathname, routeIdentity]);
};
