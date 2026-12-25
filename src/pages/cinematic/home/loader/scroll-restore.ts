import { readStored, writeStored } from '@/lib/storage';

/**
 * Restore the prototype's saved home scroll. Recognized route fragments take precedence. A saved place may be
 * moved to where the page rests near it.
 */
export function restoreHomeScroll(
  fragmentScrollTop?: number,
  rest: (scrollTop: number) => number = (y) => y
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let previous: ScrollRestoration | undefined;
  let saved = fragmentScrollTop;
  try {
    previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
  } catch {
    // The browser keeps its own way.
  }
  if (saved === undefined) {
    const stored = readStored('session', 'mk-y');
    if (stored !== null) saved = rest(Number(stored));
  }
  if (saved !== undefined && Number.isFinite(saved) && saved >= 0) window.scrollTo(0, saved);

  const save = () => writeStored('session', 'mk-y', String(Math.round(window.scrollY)));
  const onScroll = () => {
    clearTimeout(timer);
    timer = setTimeout(save, 120);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pagehide', save);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pagehide', save);
    if (previous !== undefined) history.scrollRestoration = previous;
  };
}
