import { Suspense, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';

import { InteractionLayer } from '@/components/common/interaction-layer';
import { LoadingOverlay } from '@/components/common/loading-overlay';
import { RouteSignal } from '@/components/common/route-signal';
import { SignalCanvas } from '@/components/common/signal-canvas';
import { useThemeSync } from '@/hooks/theme.store';

export const ClassicShell = () => {
  useThemeSync();
  const [showIntro, setShowIntro] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!showIntro) return;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [showIntro]);

  return (
    <div className="min-h-screen transition-colors duration-300">
      <Suspense fallback={<LoadingOverlay />}>
        <div className="contents" inert={showIntro}>
          <Outlet />
        </div>
        {showIntro && <LoadingOverlay onComplete={() => setShowIntro(false)} />}
      </Suspense>
      <RouteSignal />
      <SignalCanvas />
      <InteractionLayer />
    </div>
  );
};
