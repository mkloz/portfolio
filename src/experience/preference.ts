import { useEffect, useState } from 'react';

export type Experience = 'classic' | 'cinematic';

const MOUSE = '(hover: hover) and (pointer: fine)';
/**
 * A desktop window with a mouse. A 4K monitor at 300% or more reports a small window, but each of its pixels is
 * large and drawn with many dots, so the film fitted to it still reads; such a dense screen may be smaller.
 */
export const CINEMATIC_CAPABILITY = [
  `(min-width: 1024px) and (min-height: 600px) and ${MOUSE}`,
  `(min-resolution: 2.5dppx) and (min-width: 900px) and (min-height: 420px) and ${MOUSE}`
].join(', ');
/** A small window on a dense screen may also be a page zoomed in to read it, which the film cannot answer. */
const fitsTheFilm = (capability: MediaQueryList) =>
  capability.matches &&
  ((window.innerWidth >= 1024 && window.innerHeight >= 600) || window.outerWidth < window.innerWidth * 1.4);
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const EXPERIENCE_STORAGE_KEY = 'mk-experience';

const readPreference = (): Experience | undefined => {
  try {
    const value = window.localStorage.getItem(EXPERIENCE_STORAGE_KEY);
    if (value === 'classic' || value === 'cinematic') return value;
  } catch {
    // A browser that blocks storage can still keep the preference in this app session.
  }
};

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
    try {
      window.localStorage.setItem(EXPERIENCE_STORAGE_KEY, next);
    } catch {
      // The in-memory choice applies even if writing to storage fails.
    }
  };

  const preferred = choice ?? (reducedMotion ? 'classic' : 'cinematic');
  return { eligible, physicalMatch, preferred, reducedMotion, choose };
};
