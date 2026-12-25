import { type RefObject, useRef } from 'react';

import type { RowCard } from '../hero/floating-cards';
import type { HeroIntro } from '../hero/hero';
import { settleLoaderAssets } from './assets';
import type { LoaderDestination } from './destination';
import type { LoaderHandle } from './loader';

// The hero's own intro starts this long after the loader lands on it.
const HERO_INTRO_DELAY_MS = 40;
/** And this long after its row begins to open. */
const NAME_AFTER_MS = 420;

interface LoaderHandoffOptions {
  readonly loader: RefObject<LoaderHandle | null>;
  /** Whether the loader shows; it does not under reduced motion. */
  readonly showLoader: boolean;
  /** Where the loader should land, with the hero painted at this point of its intro. */
  readonly measure: (intro: HeroIntro) => LoaderDestination;
  /** Gives the loader's row to what floats round the name, if that is ready for it. */
  readonly takeRow: (row: readonly RowCard[], now: number) => boolean;
  readonly invalidate: () => void;
  /** All that the loader waits for is there. */
  readonly onLoaded: () => void;
  /** The loader has finished and can go. */
  readonly onDone: () => void;
}

/**
 * The loader's hand-off to the film: where it lands, how much of what it waits for has loaded, and the
 * hero intro that starts when it lands.
 */
export function useLoaderHandoff({
  loader,
  showLoader,
  measure,
  takeRow,
  invalidate,
  onLoaded,
  onDone
}: LoaderHandoffOptions) {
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
            if (loaded === total) onLoaded();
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
    /** The loader's row opens: the name comes up while its cards are on their way. */
    open: (row: readonly RowCard[], now: number) => {
      const opens = takeRow(row, now);
      if (opens) intro.current = { startedAt: now + NAME_AFTER_MS, handedAt: Infinity };
      return opens;
    },
    land: (landed: LoaderDestination, now: number) => {
      if (intro.current.startedAt !== null) intro.current = { ...intro.current, handedAt: now };
      else intro.current = { startedAt: landed.kind === 'hero' ? now + HERO_INTRO_DELAY_MS : -1, handedAt: now };
    },
    settle: () => {
      if (intro.current.startedAt === null) intro.current = { startedAt: -1 };
      onDone();
      invalidate();
    }
  };
}
