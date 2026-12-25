import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { browserDriver, createAnimationScheduler } from '@/lib/cinematic/scheduler';

export type FilmScheduler = ReturnType<typeof createAnimationScheduler>;

/**
 * The frame loop shared by the film and its sections. It follows the
 * reduced-motion preference, and `invalidate` asks it for a frame.
 */
export function useFilmLoop(reducedMotion: boolean) {
  const schedulerRef = useRef<FilmScheduler | null>(null);
  const wakeRef = useRef<(() => void) | undefined>(undefined);
  const reduced = useRef(reducedMotion);
  useLayoutEffect(() => {
    reduced.current = reducedMotion;
  }, [reducedMotion]);
  // Stable for children whose effects depend on it.
  const [invalidate] = useState(() => () => wakeRef.current?.());
  useEffect(() => {
    schedulerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);
  const getScheduler = () =>
    (schedulerRef.current ??= createAnimationScheduler(browserDriver, {
      reducedMotion: reduced.current,
      visible: !document.hidden
    }));
  return { schedulerRef, wakeRef, reduced, invalidate, getScheduler };
}
