import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';

import { useThemeSync } from '@/hooks/theme.store';

export const ClassicShell = () => {
  useThemeSync();

  return (
    <div className="min-h-screen">
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </div>
  );
};
