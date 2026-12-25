import { lazy, Suspense, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';

import { InteractionLayer } from '@/components/common/interaction-layer';
import { LoadingOverlay } from '@/components/common/loading-overlay';
import { RouteSignal } from '@/components/common/route-signal';
import { SignalCanvas } from '@/components/common/signal-canvas';
import { MotionContext, SkipIntroContext } from '@/experience/experience-context';

const MotionLayer = lazy(() => import('@/components/motion/motion-layer'));

const INTRO_KEY = 'mk-intro';
/** The intro has been seen in this tab. */
const introSeen = () => {
  try {
    return window.sessionStorage.getItem(INTRO_KEY) !== null;
  } catch {
    return false;
  }
};

/** Every page but the film: the simple version, and the shared pages with the animated version's additions. */
export const ClassicShell = () => {
  const motion = useContext(MotionContext);
  const skipIntro = useContext(SkipIntroContext);
  const [showIntro, setShowIntro] = useState(
    () => !motion && !skipIntro && !introSeen() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (!showIntro) return;
    try {
      window.sessionStorage.setItem(INTRO_KEY, 'seen');
    } catch {
      // Without storage it plays each time.
    }
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [showIntro]);

  useLayoutEffect(() => {
    if (!motion) return;
    const root = document.documentElement;
    root.dataset.version = 'motion';
    return () => {
      delete root.dataset.version;
    };
  }, [motion]);

  return (
    <div className="min-h-screen transition-colors duration-300">
      {/* The loader is the simple version's. The animated one comes up from black. */}
      <Suspense fallback={motion ? null : <LoadingOverlay />}>
        <div className="contents" inert={showIntro}>
          <Outlet />
        </div>
        {showIntro && <LoadingOverlay onComplete={() => setShowIntro(false)} />}
      </Suspense>
      {motion ? (
        <Suspense fallback={null}>
          <MotionLayer />
        </Suspense>
      ) : (
        <>
          <RouteSignal />
          <SignalCanvas />
        </>
      )}
      <InteractionLayer />
    </div>
  );
};
