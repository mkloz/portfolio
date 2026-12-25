// @vitest-environment jsdom

import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RouteScroll } from '@/components/common/route-scroll';

describe('route scroll', () => {
  let root: Root;
  let router: ReturnType<typeof createBrowserRouter>;
  const went: string[] = [];

  const scrollTo = (y: number) => {
    vi.stubGlobal('scrollY', y);
    window.dispatchEvent(new Event('scroll'));
  };
  const frame = () => act(async () => void (await new Promise((resolve) => requestAnimationFrame(resolve))));
  const open = async (to: string) => {
    await act(async () => void (await router.navigate(to)));
    await frame();
  };
  const goBack = async () => {
    const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    await act(async () => {
      window.history.back();
      await arrived;
    });
    await frame();
  };

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('scrollTo', ({ top }: ScrollToOptions) => went.push(`to ${top}`));
    Element.prototype.scrollIntoView = function scrollIntoView() {
      went.push(`to #${this.id}`);
    };
    window.history.replaceState(null, '', '/');
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const page = (
      <>
        <Outlet />
        <section id="projects" />
        <RouteScroll />
      </>
    );
    router = createBrowserRouter([{ path: '*', element: page }]);
    await act(async () => root.render(<RouterProvider router={router} />));
    await frame();
    went.length = 0;
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('opens a page at its top, and goes back to where the visitor was', async () => {
    scrollTo(2300);
    await open('/projects/uevent');
    scrollTo(900);
    await goBack();
    expect(went).toEqual(['to 0', 'to 2300']);
  });

  it('goes to a section again when its link is pressed again', async () => {
    await open('/#projects');
    scrollTo(4000);
    await open('/#projects');
    expect(went).toEqual(['to #projects', 'to #projects']);
  });

  it('stays where it is while a picture opens, changes and closes', async () => {
    scrollTo(700);
    await open('/?image=map');
    await open('/?image=auth');
    await goBack();
    expect(went).toEqual([]);
  });
});
