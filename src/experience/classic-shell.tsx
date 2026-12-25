import { lazy, Suspense, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';

import { LoadingOverlay } from '@/components/common/loading-overlay';
import { RouteScroll } from '@/components/common/route-scroll';
import { RouteSignal } from '@/components/common/route-signal';
import { SignalCanvas } from '@/components/common/signal-canvas';
import { MotionContext, SkipIntroContext } from '@/experience/experience-context';
import { reducedMotion } from '@/lib/media';
import { readStored, writeStored } from '@/lib/storage';

const MotionLayer = lazy(() => import('@/components/motion/motion-layer'));

const INTRO_KEY = 'mk-intro';
/** The intro has been seen in this tab. */
const introSeen = () => readStored('session', INTRO_KEY) !== null;

/** Every page but the film: the simple version, and the shared pages with the animated version's additions. */
export const ClassicShell = () => {
  const motion = useContext(MotionContext);
  const skipIntro = useContext(SkipIntroContext);
  const [showIntro, setShowIntro] = useState(() => !motion && !skipIntro && !introSeen() && !reducedMotion());

  useEffect(() => {
    if (!showIntro) return;
    writeStored('session', INTRO_KEY, 'seen');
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
    <div className="min-h-screen">
      {/* The loader is the simple version's. The animated one comes up from black. */}
      <Suspense fallback={motion ? null : <LoadingOverlay />}>
        <div className="contents" inert={showIntro}>
          <Outlet />
        </div>
        {/* Beside the page and not above it, so it waits for the page as the page does. */}
        <RouteScroll />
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
    </div>
  );
};
