import type { CinematicEntry } from './experience-gate';

export const cinematicEntry: CinematicEntry = {
  // Findafew's cinematic page is not built yet; until it is, every project opens its classic page.
  supportsProject: () => false,
  load: () => import('@/pages/cinematic')
};
