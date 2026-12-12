import type { CinematicProps } from '@/experience/experience-gate';

import { CinematicHome } from './home/home';

/**
 * The lazily loaded cinematic experience. One home stays mounted for both routes, so a project page
 * opens over it and closes back onto it.
 */
export default function CinematicRoot({ route, reducedMotion }: CinematicProps) {
  return <CinematicHome reducedMotion={reducedMotion} project={route.kind === 'project' ? route.slug : null} />;
}
