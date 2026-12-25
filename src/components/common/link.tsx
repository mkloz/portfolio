import { type ComponentProps, useContext } from 'react';
import { flushSync } from 'react-dom';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';

import { MotionContext } from '@/experience/experience-context';
import { isPlainClick } from '@/lib/plain-click';
import { preloadPortfolioRoute } from '@/lib/route-preload';
import { dipToBlack, runViewTransition } from '@/lib/view-transition';

interface LinkProps extends Omit<ComponentProps<typeof RouterLink>, 'to'> {
  to: string;
  /** Leaves the page in a way of its own: it is given the navigation to run once the page may change. */
  routeTransition?: (navigate: () => void) => Promise<void>;
}

/** The next Tab goes on from here, as after the browser's own jump to a place on the page. */
const tabFrom = (place: HTMLElement | null) => {
  if (!place) return;
  place.tabIndex = -1;
  place.focus({ preventScroll: true });
  place.blur();
  place.removeAttribute('tabindex');
};

/** A link to another page of the site, fetched as it is pointed at and opened with the version's own transition. */
export const Link = ({ to, routeTransition, onClick, onFocus, onPointerEnter, ...props }: LinkProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const motion = useContext(MotionContext);
  const preload = () => preloadPortfolioRoute(to, motion);

  return (
    <RouterLink
      {...props}
      to={to}
      onFocus={(event) => {
        onFocus?.(event);
        void preload();
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        void preload();
      }}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlainClick(event)) return;

        const destination = new URL(to, window.location.href);
        // Another site, or an address to write to, is the browser's to open.
        if (destination.origin !== window.location.origin) return;
        const section = destination.hash.slice(1);
        if (destination.pathname === location.pathname) {
          tabFrom(document.getElementById(section));
          return;
        }

        event.preventDefault();
        const open = () => {
          // A view transition must see the new route in the DOM when its callback returns.
          // eslint-disable-next-line @eslint-react/dom-no-flush-sync
          flushSync(() => navigate(to));
          if (section !== 'projects')
            window.scrollTo({ top: 0, left: 0, behavior: routeTransition ? 'instant' : 'auto' });
        };
        const transition = routeTransition
          ? routeTransition(open)
          : motion
            ? dipToBlack(open, preload())
            : runViewTransition(open);

        void transition.catch(open);

        if (section) {
          void transition.then(() => {
            window.requestAnimationFrame(() =>
              document.getElementById(section)?.scrollIntoView({ block: 'start', behavior: 'auto' })
            );
          });
        }
      }}
    />
  );
};
