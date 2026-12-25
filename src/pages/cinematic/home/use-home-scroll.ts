import { useRef } from 'react';

import {
  advanceHomeScroll,
  HOME_SCROLL_UNIT,
  homeSceneToScroll,
  type HomeScrollState,
  homeScrollUnits
} from '@/lib/cinematic/timeline';

const atRest = (): HomeScrollState => ({ units: homeScrollUnits(window.scrollY, 0), velocity: 0 });

interface HomeScrollOptions {
  readonly invalidate: () => void;
  /** Paint a frame at once, for jumps. */
  readonly draw: () => void;
}

/** The scroll spring: the film follows the page's scroll position with a little lag. */
export function useHomeScroll({ invalidate, draw }: HomeScrollOptions) {
  const scroll = useRef<HomeScrollState>(atRest());
  return {
    /** Stop the spring where the page is. */
    rest: () => {
      scroll.current = atRest();
    },
    /** Move the spring one frame towards the page's scroll position, read by the caller at the start of the frame. */
    advance: (dt: number, reducedMotion: boolean, scrollY: number) => {
      const target = homeScrollUnits(scrollY, 0);
      scroll.current = advanceHomeScroll(scroll.current, target, dt, reducedMotion);
      return { target, units: scroll.current.units };
    },
    /** Put the film on a scene at once, drawn, with the spring at rest. */
    jump: (outerTime: number) => {
      window.scrollTo({ top: homeSceneToScroll(outerTime) * HOME_SCROLL_UNIT, behavior: 'instant' });
      scroll.current = atRest();
      draw();
    },
    /** Move the page to a scene that looks the same, unseen. */
    slip: (outerTime: number) => {
      window.scrollTo({ top: homeSceneToScroll(outerTime) * HOME_SCROLL_UNIT, behavior: 'instant' });
      scroll.current = atRest();
    },
    /** Scroll the page to a scene; the spring follows. */
    seek: (outerTime: number, behavior: ScrollBehavior) => {
      window.scrollTo({ top: homeSceneToScroll(outerTime) * HOME_SCROLL_UNIT, behavior });
      invalidate();
    }
  };
}
