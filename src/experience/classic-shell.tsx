import { lazy, Suspense, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';

import { InteractionLayer } from '@/components/common/interaction-layer';
import { LoadingOverlay } from '@/components/common/loading-overlay';
import { RouteSignal } from '@/components/common/route-signal';
import { SignalCanvas } from '@/components/common/signal-canvas';
import { MotionContext, SkipIntroContext } from '@/experience/experience-context';
import { useThemeSync } from '@/hooks/theme.store';

const MotionLayer = lazy(() => import('@/components/motion/motion-layer'));

/** Every page but the film: the simple version, and the shared pages with the animated version's additions. */
export const ClassicShell = () => {
  useThemeSync();
  const motion = useContext(MotionContext);
  const skipIntro = useContext(SkipIntroContext);
  const [showIntro, setShowIntro] = useState(
    () => !skipIntro && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (!showIntro) return;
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
      <Suspense fallback={<LoadingOverlay />}>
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
