import type { CinematicEntry } from './experience-gate';

export const cinematicEntry: CinematicEntry = {
  // Only Findafew has a cinematic page so far; the other projects open their classic pages.
  supportsProject: (slug) => slug === 'findafew',
  load: () => import('@/pages/cinematic')
};
