import { type ComponentType, createElement, lazy, useState } from 'react';

/**
 * A page in a chunk of its own. Once `preload` has fetched it, it renders at once: a plain lazy component suspends the
 * first time even then, and React holds the loader it puts up for 300 ms.
 */
export function lazyPage(load: () => Promise<ComponentType>) {
  let ready: ComponentType | undefined;
  let loading: Promise<ComponentType> | undefined;
  const preload = () =>
    (loading ??= load().then(
      (page) => (ready = page),
      (error: unknown) => {
        // The next try fetches it again.
        loading = undefined;
        throw error;
      }
    ));
  const Later = lazy(() => preload().then((page) => ({ default: page })));

  function LazyPage() {
    // Kept for as long as the page is mounted, so arriving late does not mount it twice.
    const [page] = useState<ComponentType>(() => ready ?? Later);
    return createElement(page);
  }
  return Object.assign(LazyPage, { preload });
}
