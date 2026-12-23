import type { CinematicEntry } from './experience-gate';

export const cinematicEntry: CinematicEntry = {
  // The image format is settled while the code loads, so the film's first frame asks for the right files.
  load: () =>
    Promise.all([
      import('@/pages/cinematic'),
      import('@/assets/cinematic/images').then(({ settleImageFormat }) => settleImageFormat())
    ]).then(([page]) => page)
};
