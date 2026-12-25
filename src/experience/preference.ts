import { useEffect, useState } from 'react';

import { readStored, writeStored } from '@/lib/storage';

export type Experience = 'classic' | 'cinematic';

export const MOUSE = '(hover: hover) and (pointer: fine)';
/**
 * A desktop window with a mouse. A 4K monitor at 300% or more reports a small window, but each of its pixels is
 * large and drawn with many dots, so the film fitted to it still reads; such a dense screen may be smaller.
 */
export const CINEMATIC_CAPABILITY = [
  `(min-width: 1024px) and (min-height: 600px) and ${MOUSE}`,
  `(min-resolution: 2.5dppx) and (min-width: 900px) and (min-height: 420px) and ${MOUSE}`
].join(', ');
/** A small window on a dense screen may also be a page zoomed in to read it, which the film cannot answer. */
const opensTheFilm = (capability: MediaQueryList) =>
  capability.matches &&
  ((window.innerWidth >= 1024 && window.innerHeight >= 600) || window.outerWidth < window.innerWidth * 1.4);
/** How many dots a pixel had when the film last had the window it asks for. */
const FILM_DENSITY_KEY = 'mk-film-density';
/**
 * Once it has had that window, it stays while the window only gives up some room, as when the browser's tools open beside
 * the page. Zooming in leaves less room too, but there the pixels grow, and it is the simple version that answers.
 */
const fitsTheFilm = (capability: MediaQueryList) => {
  const density = window.devicePixelRatio;
  if (opensTheFilm(capability)) {
    writeStored('session', FILM_DENSITY_KEY, String(density));
    return true;
  }
  return (
    window.innerWidth >= 800 &&
    window.innerHeight >= 450 &&
    density <= Number(readStored('session', FILM_DENSITY_KEY)) &&
    window.matchMedia(MOUSE).matches
  );
};
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const EXPERIENCE_STORAGE_KEY = 'mk-experience';

const readPreference = (): Experience | undefined => {
  const value = readStored('local', EXPERIENCE_STORAGE_KEY);
  return value === 'classic' || value === 'cinematic' ? value : undefined;
};

const preferredBy = (choice: Experience | undefined, reducedMotion: boolean): Experience =>
  choice ?? (reducedMotion ? 'classic' : 'cinematic');

/** Whether the address and the visitor's choice lead to the film. */
export const opensOnFilm = () =>
  window.location.pathname === '/' &&
  fitsTheFilm(window.matchMedia(CINEMATIC_CAPABILITY)) &&
  preferredBy(readPreference(), window.matchMedia(REDUCED_MOTION).matches) === 'cinematic';

export const useExperiencePreference = (enabled: boolean) => {
  const [choice, setChoice] = useState(() => (enabled ? readPreference() : undefined));
  const [eligible, setEligible] = useState(() => enabled && fitsTheFilm(window.matchMedia(CINEMATIC_CAPABILITY)));
  const [physicalMatch, setPhysicalMatch] = useState(eligible);
  const [reducedMotion, setReducedMotion] = useState(() => enabled && window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    if (!enabled) return;

    const capability = window.matchMedia(CINEMATIC_CAPABILITY);
    const motion = window.matchMedia(REDUCED_MOTION);
    let timer: number | undefined;

    const updateEligibility = () => setEligible(fitsTheFilm(capability));
    const updateMotion = () => setReducedMotion(motion.matches);
    const queueEligibilityUpdate = () => {
      setPhysicalMatch(fitsTheFilm(capability));
      window.clearTimeout(timer);
      timer = window.setTimeout(updateEligibility, 200);
    };

    capability.addEventListener('change', queueEligibilityUpdate);
    window.addEventListener('resize', queueEligibilityUpdate);
    motion.addEventListener('change', updateMotion);
    // Catch any change between the first render and the subscription; React skips it when nothing changed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhysicalMatch(fitsTheFilm(capability));
    updateEligibility();
    updateMotion();

    return () => {
      window.clearTimeout(timer);
      capability.removeEventListener('change', queueEligibilityUpdate);
      window.removeEventListener('resize', queueEligibilityUpdate);
      motion.removeEventListener('change', updateMotion);
    };
  }, [enabled]);

  const choose = (next: Experience) => {
    setChoice(next);
    writeStored('local', EXPERIENCE_STORAGE_KEY, next);
  };

  const preferred = preferredBy(choice, reducedMotion);
  return { eligible, physicalMatch, preferred, reducedMotion, choose };
};
