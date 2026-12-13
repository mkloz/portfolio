import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { createAnimationScheduler } from '@/lib/cinematic/scheduler';

export type FilmScheduler = ReturnType<typeof createAnimationScheduler>;

/**
 * The one frame loop that the film, its sections and an open project page share. It follows the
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
  // Created on first use, because a project page's effects run before the home's own.
  const getScheduler = () =>
    (schedulerRef.current ??= createAnimationScheduler(
      {
        now: () => performance.now(),
        requestFrame: (callback) => window.requestAnimationFrame(callback),
        cancelFrame: (handle) => window.cancelAnimationFrame(handle),
        setTimer: (callback, delay) => window.setTimeout(callback, delay),
        clearTimer: (handle) => window.clearTimeout(handle)
      },
      { reducedMotion: reduced.current, visible: !document.hidden }
    ));
  return { schedulerRef, wakeRef, reduced, invalidate, getScheduler };
}
