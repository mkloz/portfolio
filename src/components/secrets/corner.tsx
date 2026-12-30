import './controls.css';
import './corner.css';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { lookAgain } from '@/components/motion/look-again';
import { getDiscoveryRoute } from '@/data/discovery';
import { hasKeyboard } from '@/lib/media';
import { LOST_PAGE, NAME_PAGE, type SecretId, secretsFor, useFoundSecrets } from '@/lib/secrets';

import { FindsList } from './finds-list';
import { StepText } from './step-text';
import { cornerOpen, currentVersion, footCounts, idling, pagePlaces, type Place } from './switches';

/** The first find opens the count out into words for so long, so that it is seen what it is. */
const SAYS_MS = 4200;
/** The page scrolled this far, in pixels, is on its way elsewhere, and the list closes. */
const SCROLLED_AWAY = 60;

/** Anything that lives on the home page is reached through its address from any other. */
const HOME = '/';
const NOWHERE: ReturnType<typeof placesHere> = { places: {}, beside: [] };

/** Where things are from here: a way there, the page that has them, or in sight of the list. */
function placesHere(path: string) {
  const places: Partial<Record<SecretId, Place>> = { turn: LOST_PAGE, ...pagePlaces.current };
  const beside: SecretId[] = [];
  for (const { id } of secretsFor(currentVersion(), true, [])) {
    if (places[id]) continue;
    if (document.querySelector(`[data-secret~="${id}"]`)) beside.push(id);
    else if (id === 'names') places[id] = NAME_PAGE;
    else if (path !== HOME) places[id] = HOME;
  }
  return { places, beside };
}

/**
 * What has been found, counted in the corner of the window from the first find on: it says that there is more, and opens
 * the list of it where the visitor is. A find comes here from its caption (find-caption.tsx), and until then it is one of
 * those `coming`.
 */
export const Corner = ({ coming }: { coming: number }) => {
  const id = useId();
  const { pathname } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const open = cornerOpen.use();
  const footed = footCounts.use();
  const idle = idling.use();
  const found = useFoundSecrets();
  const version = currentVersion();
  const [keyboard] = useState(hasKeyboard);
  const total = secretsFor(version, keyboard || version === 'film', found).length;
  const { places, beside } = useMemo(() => (open ? placesHere(pathname) : NOWHERE), [open, pathname]);
  const [says, setSays] = useState(false);
  const lost = getDiscoveryRoute(pathname).kind === 'not-found';

  const here = found.length - coming;
  const left = total - here;
  // Found on an earlier visit, they are only a count; the one that has just come here says that there are more.
  const [before] = useState(here);
  useEffect(() => {
    if (here === before || !left) return;
    const starts = window.setTimeout(() => setSays(true), 420);
    const ends = window.setTimeout(() => setSays(false), SAYS_MS);
    return () => {
      window.clearTimeout(starts);
      window.clearTimeout(ends);
    };
  }, [here, before, left]);
  useEffect(lookAgain, [says, open]);

  // Another page, or the mark on its way over this one, closes it. It may have been opened before this was here.
  const place = `${pathname} ${idle}`;
  const last = useRef(place);
  useEffect(() => {
    if (last.current !== place) cornerOpen.set(false);
    last.current = place;
  }, [place]);

  useEffect(() => {
    if (!open) return;
    const from = window.scrollY;
    const close = () => cornerOpen.set(false);
    // Opened with the keyboard from elsewhere, the list is where it goes on, and Escape leads back.
    const opener = document.activeElement;
    const away = opener instanceof HTMLElement && opener.matches(':focus-visible') && !root.current?.contains(opener);
    if (away) root.current?.querySelector<HTMLElement>('.finds-list :is(a, button)')?.focus({ preventScroll: true });
    const onPress = ({ target }: PointerEvent) => {
      // The count in the footer closes it itself.
      if (target instanceof Element && !root.current?.contains(target) && !target.closest('.secrets-count')) close();
    };
    const onKey = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return;
      if (root.current?.contains(document.activeElement))
        (away && opener.isConnected ? opener : button.current)?.focus({ preventScroll: true });
      close();
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - from) > SCROLLED_AWAY) close();
    };
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPress);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [open]);

  // The side menu of the film opens the list before anything is found too.
  const shown = open || (here > 0 && !footed);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-finds', shown);
    return () => document.documentElement.removeAttribute('data-finds');
  }, [shown]);

  return (
    <div
      ref={root}
      className="finds"
      data-open={open}
      data-shown={shown}
      data-due={shown || coming > 0}
      data-version={version}>
      <div className="finds-dim" aria-hidden="true" />
      <div id={id} className="finds-list" data-links role="group" aria-label="Things to find">
        <FindsList
          version={version}
          keyboard={keyboard || version === 'film'}
          places={places}
          open={open}
          beside={beside}
          onGo={() => cornerOpen.set(false)}
          onLeave={pagePlaces.leave}
        />
      </div>
      <button
        ref={button}
        type="button"
        className="finds-count quiet-control"
        aria-expanded={open}
        aria-controls={id}
        aria-label={open ? undefined : `${here} / ${total} hidden things found`}
        onClick={() => {
          setSays(false);
          cornerOpen.set(!open);
        }}>
        <span data-glass="word">
          <StepText
            text={open ? 'Close' : says && left && !lost ? `${left} more to find` : `${here} / ${total}`}
            hover
          />
        </span>
      </button>
    </div>
  );
};
