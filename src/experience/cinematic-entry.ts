import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';

import type { CinematicEntry } from './experience-gate';

export const cinematicEntry: CinematicEntry = {
  // Only Findafew has a cinematic page so far; the other projects open their classic pages.
  supportsProject: (slug) => slug === FEATURED_PROJECT.slug,
  load: () => import('@/pages/cinematic')
};
