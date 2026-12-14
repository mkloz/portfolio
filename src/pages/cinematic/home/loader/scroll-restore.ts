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
    if (saved === undefined) {
      const stored = sessionStorage.getItem('mk-y');
      if (stored !== null) saved = rest(Number(stored));
    }
  } catch {
    // Explicit fragment navigation remains available when browser storage is blocked.
  }
  if (saved !== undefined && Number.isFinite(saved) && saved >= 0) window.scrollTo(0, saved);

  const save = () => {
    try {
      sessionStorage.setItem('mk-y', String(Math.round(window.scrollY)));
    } catch {
      // The page remains usable without restoration.
    }
  };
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
