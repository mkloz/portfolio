import type { CinematicProps } from '@/experience/experience-gate';

import { CinematicHome } from './home/home';

/** The lazily loaded cinematic experience. Findafew's page is not ported yet, so projects stay classic. */
export default function CinematicRoot({ route, reducedMotion }: CinematicProps) {
  if (route.kind === 'home') return <CinematicHome reducedMotion={reducedMotion} />;
  return null;
}
