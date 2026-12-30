import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { getDiscoveryRoute } from '@/data/discovery';
import type { Point } from '@/lib/cinematic/types';
import { findSecret, type SecretId } from '@/lib/secrets';

import { watchThings } from './beckon';
import { greet } from './console-greeting';
import { Corner } from './corner';
import { FindCaption } from './find-caption';
import { watchHire } from './hire';
import { watchIdle } from './idle';
import { endLead, lead } from './lead';
import { restoreNegative } from './negative';
import { Paper } from './paper';
import { negativeKept, takeAsked } from './switches';

/** Everything the easter eggs need on every page. It loads once the page is idle; see secrets-mount.tsx. */
export default function SecretsLayer({ news }: { news: readonly SecretId[] }): ReactNode {
  const { pathname } = useLocation();
  const pointer = useRef<Point | null>(null);

  useEffect(() => {
    greet();
    if (negativeKept()) restoreNegative();
    // The rain is fetched by now, so the first drop falls as the city is pressed.
    void import('./rain');
    const stops = [watchIdle(), watchThings(), watchHire()];
    return () => stops.forEach((stop) => stop());
  }, []);

  useEffect(() => {
    if (getDiscoveryRoute(pathname).kind === 'not-found') findSecret('turn');
    // The address asks for one of them. On the home page its list goes there (secrets-counter.tsx).
    const asked = pathname === '/' ? undefined : takeAsked();
    if (asked) lead(asked, null);
    return endLead;
  }, [pathname]);

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  // Before any pointer is seen, the middle of the window, which leaves a caption at the foot.
  const lastPointer = useCallback(() => pointer.current ?? { x: innerWidth / 2, y: innerHeight / 2 }, []);
  const [said, setSaid] = useState(0);
  return (
    <>
      <Corner coming={news.length - said} />
      <FindCaption news={news} pointer={lastPointer} onSaid={setSaid} />
      <Paper />
    </>
  );
}
