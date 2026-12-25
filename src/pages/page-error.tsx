import { useEffect, useState } from 'react';

import { readStored, writeStored } from '@/lib/storage';

const RELOADED_KEY = 'mk-reloaded';
/** A second failure this soon after a reload is not cured by another one. */
const AGAIN_MS = 30_000;

/**
 * In place of a page that did not come. A page opened before a release asks for files that the release took away, and
 * a new document knows the new ones, so the first failure reloads it. After that the visitor is asked.
 */
export const PageError = () => {
  const [reloads] = useState(
    () => navigator.onLine && Date.now() - Number(readStored('session', RELOADED_KEY)) > AGAIN_MS
  );
  useEffect(() => {
    if (!reloads) return;
    writeStored('session', RELOADED_KEY, String(Date.now()));
    // Without storage it would not know that it has reloaded, and go on for ever.
    if (readStored('session', RELOADED_KEY)) window.location.reload();
  }, [reloads]);

  return (
    <main className="content-shell flex min-h-svh flex-col items-start justify-center gap-6 px-5 text-foreground md:px-8 lg:px-12">
      <h1 className="font-display text-[clamp(3.5rem,11vw,9rem)] uppercase leading-[0.95]">Didn&apos;t load</h1>
      <p className="max-w-lg text-xl font-medium leading-relaxed text-white/65">
        The page didn&apos;t arrive. It may be the connection.
      </p>
      <button
        type="button"
        className="min-h-12 bg-primary px-6 font-semibold text-primary-foreground"
        onClick={() => window.location.reload()}>
        Try again
      </button>
    </main>
  );
};
