import './controls.css';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { hasKeyboard } from '@/lib/media';
import { askedFor, countWords, type SecretId, secretsFor, useFoundSecrets } from '@/lib/secrets';
import { cn } from '@/lib/utils';

import { pageBusy } from './page-busy';
import { showWay } from './show-way';
import { StepText } from './step-text';
import { cornerOpen, footCounts, pagePlaces, type Places, takeAsked } from './switches';

/** How often to look whether the page is there. */
const ARRIVED_MS = 100;

/**
 * The count of what has been found, in the small print of both footers. It opens the list of them all in the corner of
 * the window (corner.tsx), where the count stands on the rest of the page and leaves it to this one here. The home page
 * says through it where its things are.
 */
export const SecretsCounter = ({
  version,
  places,
  onReach,
  onLeave,
  className
}: {
  version: 'film' | 'simple';
  /** Where the home page has them: a way to go there, or another page. */
  places: Places;
  /** Goes to the footer, which has some of them itself. */
  onReach: () => void;
  /** In the film, before another page opens. */
  onLeave?: () => void;
  className?: string;
}) => {
  const button = useRef<HTMLButtonElement>(null);
  const [keyboard] = useState(() => version === 'film' || hasKeyboard());
  const found = useFoundSecrets();
  const open = cornerOpen.use();

  const reach = useEffectEvent(onReach);
  useEffect(() => {
    const here = () => reach();
    pagePlaces.current = { rain: here, negative: here, ...places };
    pagePlaces.leave = onLeave;
    return () => {
      pagePlaces.current = {};
      pagePlaces.leave = undefined;
    };
  }, [places, onLeave]);

  // The film knows by itself when its footer is there (chapter-nav.tsx).
  useEffect(() => {
    if (version === 'film' || !button.current) return;
    const watcher = new IntersectionObserver(([entry]) => footCounts.set(entry.isIntersecting));
    watcher.observe(button.current);
    return () => {
      watcher.disconnect();
      footCounts.set(false);
    };
  }, [version]);

  // The page was opened by the link to one of them. What is not in a place of its own is told in the list.
  const goTo = useEffectEvent((id: SecretId) => {
    const place = pagePlaces.current[id];
    if (typeof place !== 'function') return cornerOpen.set(true);
    place();
    showWay(id, null);
  });
  useEffect(() => {
    if (!askedFor(window.location.hash)) return;
    const look = window.setInterval(() => {
      if (pageBusy()) return;
      window.clearInterval(look);
      const id = takeAsked();
      if (id) goTo(id);
    }, ARRIVED_MS);
    return () => window.clearInterval(look);
  }, []);

  return (
    <button
      ref={button}
      type="button"
      className={cn('quiet-control secrets-count', className)}
      aria-expanded={open}
      onClick={() => cornerOpen.set(!open)}>
      <StepText text={countWords(found.length, secretsFor(version, keyboard, found).length)} hover />
    </button>
  );
};
