import { type ComponentProps, useContext } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { HashLink } from 'react-router-hash-link';

import { MotionContext } from '@/experience/experience-context';
import { preloadPortfolioRoute } from '@/lib/route-preload';
import { dipToBlack, runViewTransition } from '@/lib/view-transition';

interface LinkProps extends Omit<ComponentProps<typeof HashLink>, 'to'> {
  to: string;
  /** Leaves the page in a way of its own: it is given the navigation to run once the page may change. */
  routeTransition?: (navigate: () => void) => Promise<void>;
}

/** A link to another page of the site, fetched as it is pointed at and opened with the version's own transition. */
export const Link = ({ to, routeTransition, onClick, onFocus, onPointerEnter, ...props }: LinkProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const motion = useContext(MotionContext);
  const preload = () => preloadPortfolioRoute(to, motion);

  return (
    <HashLink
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
        const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
        if (event.defaultPrevented || button || metaKey || ctrlKey || shiftKey || altKey) return;

        const destination = new URL(to, window.location.href);
        // Another site, or an address to write to, is the browser's to open.
        if (destination.origin !== window.location.origin || destination.pathname === location.pathname) return;

        event.preventDefault();
        const open = () => {
          // A view transition must see the new route in the DOM when its callback returns.
          // eslint-disable-next-line @eslint-react/dom-no-flush-sync
          flushSync(() => navigate(to));
          if (destination.hash !== '#projects')
            window.scrollTo({ top: 0, left: 0, behavior: routeTransition ? 'instant' : 'auto' });
        };
        const transition = routeTransition
          ? routeTransition(open)
          : motion
            ? dipToBlack(open, preload())
            : runViewTransition(open, { kind: 'route' });

        void transition.catch(open);

        if (destination.hash) {
          void transition.then(() => {
            window.requestAnimationFrame(() =>
              document.getElementById(destination.hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'auto' })
            );
          });
        }
      }}
    />
  );
};
