import { type RefObject, useRef } from 'react';

import type { HeroIntro } from '../hero/hero';
import { settleLoaderAssets } from './assets';
import type { LoaderDestination } from './destination';
import type { LoaderHandle } from './loader';

// The hero's own intro starts this long after the loader lands on it.
const HERO_INTRO_DELAY_MS = 40;

interface LoaderHandoffOptions {
  readonly loader: RefObject<LoaderHandle | null>;
  /** Whether the loader shows; it does not under reduced motion. */
  readonly showLoader: boolean;
  /** Where the loader should land, with the hero painted at this point of its intro. */
  readonly measure: (intro: HeroIntro) => LoaderDestination;
  readonly invalidate: () => void;
  /** The loader has finished and can go. */
  readonly onDone: () => void;
}

/**
 * The loader's hand-off to the film: where it lands, how much of what it waits for has loaded, and the
 * hero intro that starts when it lands.
 */
export function useLoaderHandoff({ loader, showLoader, measure, invalidate, onDone }: LoaderHandoffOptions) {
  const intro = useRef<HeroIntro>(showLoader ? { startedAt: null, handedAt: Infinity } : { startedAt: -1 });
  const destination = useRef<LoaderDestination | null>(null);
  const progress = useRef({ loaded: 0, total: 1 });
  const resolve = () => (destination.current = measure(intro.current));
  return {
    /** Where the hero's intro is: held, playing from a time, or settled. */
    heroIntro: () => intro.current,
    // Measured again each time the loader asks (as it opens and as it flies), so it lands where the page is now.
    destination: () => resolve(),
    /** Load what the landing needs; returns how to cancel, or nothing when the loader does not show. */
    start: () =>
      showLoader
        ? settleLoaderAssets(resolve(), (loaded, total) => {
            progress.current = { loaded, total };
            invalidate();
          })
        : undefined,
    /** Measure the landing again, as after the fonts load, if the loader has already chosen one. */
    remeasure: () => {
      if (destination.current) resolve();
    },
    /** Paint the loader; returns whether it is still moving. */
    paint: (now: number, reducedMotion: boolean) =>
      loader.current?.paint({ now, width: innerWidth, height: innerHeight, ...progress.current, reducedMotion }) ??
      false,
    land: (landed: LoaderDestination, now: number) => {
      intro.current = { startedAt: landed.kind === 'hero' ? now + HERO_INTRO_DELAY_MS : -1, handedAt: now };
    },
    settle: () => {
      if (intro.current.startedAt === null) intro.current = { startedAt: -1 };
      onDone();
      invalidate();
    }
  };
}
