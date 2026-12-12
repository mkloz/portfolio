import { useEffect, useState } from 'react';

export type Experience = 'classic' | 'cinematic';

export const CINEMATIC_CAPABILITY =
  '(min-width: 1024px) and (min-height: 600px) and (hover: hover) and (pointer: fine)';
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
  const [eligible, setEligible] = useState(() => enabled && window.matchMedia(CINEMATIC_CAPABILITY).matches);
  const [physicalMatch, setPhysicalMatch] = useState(eligible);
  const [reducedMotion, setReducedMotion] = useState(() => enabled && window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    if (!enabled) return;

    const capability = window.matchMedia(CINEMATIC_CAPABILITY);
    const motion = window.matchMedia(REDUCED_MOTION);
    let timer: number | undefined;

    const updateEligibility = () => setEligible(capability.matches);
    const updateMotion = () => setReducedMotion(motion.matches);
    const queueEligibilityUpdate = () => {
      setPhysicalMatch(capability.matches);
      window.clearTimeout(timer);
      timer = window.setTimeout(updateEligibility, 200);
    };

    capability.addEventListener('change', queueEligibilityUpdate);
    motion.addEventListener('change', updateMotion);
    // Catch any change between the first render and the subscription; React skips it when nothing changed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhysicalMatch(capability.matches);
    updateEligibility();
    updateMotion();

    return () => {
      window.clearTimeout(timer);
      capability.removeEventListener('change', queueEligibilityUpdate);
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
