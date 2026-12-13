import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';

import type { CinematicEntry } from './experience-gate';

export const cinematicEntry: CinematicEntry = {
  // Only Findafew has a cinematic page so far; the other projects open their classic pages.
  supportsProject: (slug) => slug === FEATURED_PROJECT.slug,
  // The image format is settled while the code loads, so the film's first frame asks for the right files.
  load: () =>
    Promise.all([
      import('@/pages/cinematic'),
      import('@/assets/cinematic/images').then(({ settleImageFormat }) => settleImageFormat())
    ]).then(([page]) => page)
};
