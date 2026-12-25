import { useEffect, useRef, useState } from 'react';

import { footer } from '@/data/cinematic/home-copy';

import { copyText } from './copy-text';

const COPIED_MS = 1800;

interface Copying {
  readonly status: 'idle' | 'copied' | 'fallback';
  /** Presses since the last quiet moment, so that a second one is answered as a second. */
  readonly times: number;
  /** Counts those moments, so what appears for one does not carry on from the last. */
  readonly run: number;
}

/** Copying the address. Where nothing can be copied, the visitor's mail opens instead. */
export function useCopyEmail() {
  const [state, setState] = useState<Copying>({ status: 'idle', times: 0, run: 0 });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const copied = await copyText(footer.email);
    setState(({ status, times, run }) => {
      const again = status === 'copied';
      return { status: copied ? 'copied' : 'fallback', times: again ? times + 1 : 1, run: again ? run : run + 1 };
    });
    window.clearTimeout(timer.current);
    // What was said stays as it is while it leaves.
    timer.current = window.setTimeout(() => setState((now) => ({ ...now, status: 'idle' })), COPIED_MS);
    if (!copied) window.location.href = `mailto:${footer.email}`;
  };
  return { ...state, copy };
}
