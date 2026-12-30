import { lazy, Suspense, useEffect, useState } from 'react';

import { askedFor, onSecretFound, type SecretId } from '@/lib/secrets';

import { cornerOpen, negativeKept } from './switches';

// Without it, on a connection that dropped, the site is whole and only the eggs are missing.
const SecretsLayer = lazy(() => import('./secrets-layer').catch(() => ({ default: () => null })));

/** After the page has loaded, before the browser is asked for a quiet moment. */
const SETTLE_MS = 1500;

/**
 * The easter eggs' place in the app: on every page of both versions, and out of the first load. The layer comes once
 * the page is idle, or at once when something is found before that. What is found while it loads waits here for it.
 */
export const SecretsMount = () => {
  const [ready, setReady] = useState(() => negativeKept() || !!askedFor(window.location.hash));
  const asked = cornerOpen.use();
  const [news, setNews] = useState<readonly SecretId[]>([]);

  useEffect(
    () =>
      onSecretFound((id) => {
        setNews((earlier) => [...earlier, id]);
        setReady(true);
      }),
    []
  );

  useEffect(() => {
    if (ready) return;
    let idle = 0;
    const show = () => setReady(true);
    const timer = window.setTimeout(() => {
      // Safari has no idle callbacks; by now the page has had its time.
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(show, { timeout: 4000 });
      else show();
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
      if (idle) cancelIdleCallback(idle);
    };
  }, [ready]);

  return (
    (ready || asked) && (
      <Suspense fallback={null}>
        <SecretsLayer news={news} />
      </Suspense>
    )
  );
};
