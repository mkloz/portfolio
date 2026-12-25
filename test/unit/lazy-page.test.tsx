// @vitest-environment jsdom
import { act, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

import { lazyPage } from '@/lib/lazy-page';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Hello = () => <p>Hello</p>;

describe('lazyPage', () => {
  it('renders a page that was fetched ahead at once, without the loader', async () => {
    const load = vi.fn(async () => Hello);
    const Page = lazyPage(load);
    await Page.preload();
    const Loader = vi.fn(() => <p>Loading</p>);
    const host = document.createElement('div');
    const root = createRoot(host);
    act(() =>
      root.render(
        <Suspense fallback={<Loader />}>
          <Page />
        </Suspense>
      )
    );
    expect(host.textContent).toBe('Hello');
    expect(Loader).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
  });

  it('fetches again after a failure', async () => {
    const load = vi.fn(async () => Hello).mockRejectedValueOnce(new Error('offline'));
    const Page = lazyPage(load);
    await expect(Page.preload()).rejects.toThrow('offline');
    await expect(Page.preload()).resolves.toBe(Hello);
  });
});
