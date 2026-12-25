// @vitest-environment jsdom

import { act, StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MotionContext } from '@/experience/experience-context';
import type { CinematicEntry, CinematicProps } from '@/experience/experience-gate';
import { ExperienceGate } from '@/experience/experience-gate';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { CINEMATIC_CAPABILITY, MOUSE } from '@/experience/preference';
import { PORTFOLIO_ROUTE_IDS } from '@/experience/route-ids';

const storageKey = 'mk-experience';
const motionQuery = '(prefers-reduced-motion: reduce)';

const createMedia = (matches: boolean) => {
  const events = new EventTarget();
  const media = Object.assign(events, {
    matches,
    change(next: boolean) {
      media.matches = next;
      events.dispatchEvent(new Event('change'));
    }
  });
  return media;
};

const TestCinematic = ({ reducedMotion }: CinematicProps) => (
  <main data-shell="cinematic">
    Home {reducedMotion ? 'snapped' : 'animated'}
    <ExperienceSwitch />
  </main>
);

describe('experience gate', () => {
  let container: HTMLDivElement;
  let root: Root;
  let capability: ReturnType<typeof createMedia>;
  let motion: ReturnType<typeof createMedia>;
  /** Whether there still is a mouse once the window is not what the film asks for. */
  let mouse: ReturnType<typeof createMedia>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('scrollTo', vi.fn());
    capability = createMedia(true);
    motion = createMedia(false);
    mouse = createMedia(false);
    vi.stubGlobal('matchMedia', (query: string) => {
      if (query === CINEMATIC_CAPABILITY) return capability;
      if (query === motionQuery) return motion;
      if (query === MOUSE) return mouse;
      throw new Error(`Unexpected media query ${query}`);
    });
    window.localStorage.clear();
    window.sessionStorage.clear();
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const start = async ({
    path = '/',
    load = vi.fn<CinematicEntry['load']>(async () => ({ default: TestCinematic })),
    withCinematic = true,
    reload = vi.fn()
  } = {}) => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          children: [
            { id: PORTFOLIO_ROUTE_IDS.home, index: true },
            { id: PORTFOLIO_ROUTE_IDS.project, path: '/projects/:projectSlug' },
            { path: '/contact/success' },
            { path: '*' }
          ],
          element: (
            <ExperienceGate cinematic={withCinematic ? { load } : undefined} reload={reload}>
              <main data-shell="classic">
                <MotionContext.Consumer>{(on) => <i data-motion={on ? 'on' : 'off'} />}</MotionContext.Consumer>
                <ExperienceSwitch />
              </main>
            </ExperienceGate>
          )
        }
      ],
      { initialEntries: [path] }
    );
    await act(async () =>
      root.render(
        <StrictMode>
          <RouterProvider router={router} />
        </StrictMode>
      )
    );
    return { load, router };
  };

  const shell = () => container.querySelector('main')?.dataset.shell;
  const button = () => container.querySelector('button');
  const selectExperience = async () => act(async () => button()?.click());

  it('shows Cinematic in the small window of a 4K monitor, but not in a page zoomed in to read it', async () => {
    vi.stubGlobal('innerWidth', 1200);
    vi.stubGlobal('innerHeight', 540);
    vi.stubGlobal('outerWidth', 1200);
    await start();
    expect(shell()).toBe('cinematic');

    vi.stubGlobal('outerWidth', 2560);
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(shell()).toBe('classic');
  });

  describe('in a window that gets smaller', () => {
    const shrinkTo = (width: number, height: number, density = 1) =>
      act(async () => {
        vi.stubGlobal('innerWidth', width);
        vi.stubGlobal('innerHeight', height);
        vi.stubGlobal('devicePixelRatio', density);
        capability.change(false);
        await vi.advanceTimersByTimeAsync(300);
      });
    beforeEach(() => mouse.change(true));

    it('keeps the film while the tools of the browser stand beside it, until there is hardly any window left', async () => {
      await start();
      await shrinkTo(900, 860);
      expect(shell()).toBe('cinematic');
      await shrinkTo(1900, 460);
      expect(shell()).toBe('cinematic');
      await shrinkTo(700, 860);
      expect(shell()).toBe('classic');
    });

    it('gives way to Classic when it is zoomed in, or has no mouse any more', async () => {
      await start();
      await shrinkTo(960, 470, 2);
      expect(shell()).toBe('classic');
      await shrinkTo(960, 470);
      expect(shell()).toBe('cinematic');
      mouse.change(false);
      await shrinkTo(960, 860);
      expect(shell()).toBe('classic');
    });

    it('does not open the film in one that was small from the start', async () => {
      capability.change(false);
      const { load } = await start();
      expect(shell()).toBe('classic');
      expect(load).not.toHaveBeenCalled();
    });
  });

  it('keeps Classic while no Cinematic entry is registered', async () => {
    const { load } = await start({ withCinematic: false });
    expect(shell()).toBe('classic');
    expect(button()).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('adds motion to the shared pages for the animated version only', async () => {
    const motionState = () => container.querySelector('i')?.dataset.motion;
    await start({ path: '/projects/findafew' });
    expect(motionState()).toBe('on');
    act(() => motion.change(true));
    expect(motionState()).toBe('off');
    act(() => motion.change(false));
    await act(async () => {
      capability.change(false);
      vi.runAllTimers();
    });
    expect(motionState()).toBe('off');
  });

  it('leaves the shared pages still for the simple version', async () => {
    window.localStorage.setItem(storageKey, 'classic');
    await start({ path: '/projects/findafew' });
    expect(container.querySelector('i')?.dataset.motion).toBe('off');
  });

  it('defaults to Cinematic when eligible and switches without changing pathname, search, or hash', async () => {
    window.localStorage.setItem(storageKey, 'invalid');
    const { load, router } = await start({ path: '/?ref=gate#feature' });
    const originalLocation = router.state.location;
    expect(container.textContent).toContain('Home animated');
    expect(button()?.textContent).toBe('Simple view');
    expect(load).toHaveBeenCalledTimes(1);
    await selectExperience();
    expect(shell()).toBe('classic');
    expect(button()?.textContent).toBe('Cinematic view');
    expect(window.localStorage.getItem(storageKey)).toBe('classic');
    expect(router.state.location).toBe(originalLocation);
    await selectExperience();
    expect(shell()).toBe('cinematic');
    expect(window.localStorage.getItem(storageKey)).toBe('cinematic');
    expect(router.state.location).toBe(originalLocation);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it.each(['/PROJECTS/findafew', '/projects/%66indafew', '/projects/findafew//'])(
    'keeps matched project alias %s on the shared route when the preference changes',
    async (pathname) => {
      window.localStorage.setItem(storageKey, 'classic');
      const { load, router } = await start({ path: pathname + '?ref=gate#feature' });
      expect(shell()).toBe('classic');
      expect(load).not.toHaveBeenCalled();
      expect(router.state.location).toMatchObject({ pathname, search: '?ref=gate', hash: '#feature' });
      const originalLocation = router.state.location;

      await selectExperience();
      expect(shell()).toBe('classic');
      expect(load).not.toHaveBeenCalled();
      expect(router.state.location).toBe(originalLocation);

      await selectExperience();
      expect(shell()).toBe('classic');
      expect(router.state.location).toBe(originalLocation);
    }
  );

  it('defaults to Classic under reduced motion and honors explicit Cinematic with snapped motion', async () => {
    motion.change(true);
    const { load } = await start();
    expect(shell()).toBe('classic');
    expect(load).not.toHaveBeenCalled();
    await selectExperience();
    expect(container.textContent).toContain('Home snapped');
    act(() => motion.change(false));
    expect(container.textContent).toContain('Home animated');
    act(() => motion.change(true));
    expect(container.textContent).toContain('Home snapped');
    expect(window.localStorage.getItem(storageKey)).toBe('cinematic');
  });

  it('debounces resize, retains the explicit choice, and never loads during an ineligible startup', async () => {
    capability.change(false);
    motion.change(true);
    window.localStorage.setItem(storageKey, 'cinematic');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const { load } = await start();
    expect(shell()).toBe('classic');
    expect(button()).toBeNull();
    expect(load).not.toHaveBeenCalled();

    act(() => {
      capability.change(true);
      vi.advanceTimersByTime(199);
    });
    expect(shell()).toBe('classic');
    expect(load).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1));
    expect(container.textContent).toContain('Home snapped');

    act(() => {
      capability.change(false);
      vi.advanceTimersByTime(199);
    });
    expect(shell()).toBe('cinematic');
    act(() => vi.advanceTimersByTime(1));
    expect(shell()).toBe('classic');
    expect(button()).toBeNull();
    await act(async () => {
      capability.change(true);
      vi.advanceTimersByTime(200);
    });
    expect(shell()).toBe('cinematic');
    expect(load).toHaveBeenCalledTimes(1);
    expect(write).not.toHaveBeenCalledWith(storageKey, expect.anything());
  });

  it.each(['/projects/findafew', '/projects/uevent', '/projects/missing', '/contact/success', '/missing'])(
    'toggles the future preference on Classic-only route %s without loading Cinematic',
    async (path) => {
      const { load, router } = await start({ path });
      const originalLocation = router.state.location;
      expect(shell()).toBe('classic');
      expect(button()?.getAttribute('aria-pressed')).toBe('true');
      await selectExperience();
      expect(button()?.getAttribute('aria-pressed')).toBe('false');
      expect(window.localStorage.getItem(storageKey)).toBe('classic');
      await selectExperience();
      expect(button()?.getAttribute('aria-pressed')).toBe('true');
      expect(window.localStorage.getItem(storageKey)).toBe('cinematic');
      expect(router.state.location).toBe(originalLocation);
      expect(shell()).toBe('classic');
      expect(load).not.toHaveBeenCalled();

      await act(async () => router.navigate('/'));
      expect(shell()).toBe('cinematic');
      expect(load).toHaveBeenCalledTimes(1);
    }
  );

  it('keeps a usable in-memory choice when localStorage is blocked', async () => {
    const blockStorage = () => {
      throw new DOMException('Storage is unavailable', 'SecurityError');
    };
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blockStorage);
    await start();
    expect(shell()).toBe('cinematic');
    await selectExperience();
    expect(shell()).toBe('classic');
    await selectExperience();
    expect(shell()).toBe('cinematic');
  });

  it('keeps Classic on a fallback route even if a pending import resolves there', async () => {
    let resolveEntry!: (entry: Awaited<ReturnType<CinematicEntry['load']>>) => void;
    const promise = new Promise<Awaited<ReturnType<CinematicEntry['load']>>>((resolve) => {
      resolveEntry = resolve;
    });
    const { load, router } = await start({ load: vi.fn(() => promise) });
    expect(shell()).toBeUndefined();
    await act(async () => router.navigate('/contact/success'));
    expect(shell()).toBe('classic');
    await act(async () => resolveEntry({ default: TestCinematic }));
    expect(shell()).toBe('classic');
    await act(async () => router.navigate('/projects/findafew'));
    expect(shell()).toBe('classic');
    await act(async () => router.navigate('/'));
    expect(shell()).toBe('cinematic');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('falls back to Classic and reloads the same document address only when selected', async () => {
    const failure = new Error('Missing entry chunk');
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const load = vi.fn<CinematicEntry['load']>().mockRejectedValue(failure);
    const reload = vi.fn(() => expect(window.localStorage.getItem(storageKey)).toBe('cinematic'));
    const { router } = await start({ load, reload });
    expect(shell()).toBe('classic');
    expect(button()?.textContent).toBe('Cinematic view');
    expect(window.localStorage.getItem(storageKey)).toBeNull();
    expect(report).toHaveBeenCalledExactlyOnceWith('Could not load the Cinematic version.', failure);

    await act(async () => router.navigate('/contact/success'));
    await selectExperience();
    await selectExperience();
    expect(reload).not.toHaveBeenCalled();
    await act(async () => router.navigate('/?ref=gate#feature'));
    const originalLocation = router.state.location;
    expect(shell()).toBe('classic');
    expect(load).toHaveBeenCalledTimes(1);

    await selectExperience();
    expect(shell()).toBe('classic');
    expect(load).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(router.state.location).toBe(originalLocation);
  });

  it('falls back to Classic when the Cinematic version throws while rendering', async () => {
    const failure = new Error('Canvas 2D is unavailable');
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => {
      throw failure;
    };
    await start({ load: vi.fn<CinematicEntry['load']>(async () => ({ default: Broken })) });
    expect(shell()).toBe('classic');
    expect(button()?.textContent).toBe('Cinematic view');
    expect(report).toHaveBeenCalledWith('The Cinematic version failed; showing the Classic one.', failure);
  });

  it('removes match listeners and cancels a pending eligibility update on unmount', async () => {
    const capabilityRemoval = vi.spyOn(capability, 'removeEventListener');
    const motionRemoval = vi.spyOn(motion, 'removeEventListener');
    await start();
    const setTimer = vi.spyOn(window, 'setTimeout');
    const clearTimer = vi.spyOn(window, 'clearTimeout');
    act(() => capability.change(false));
    expect(setTimer).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 200);
    const eligibilityTimer = setTimer.mock.results[0].value;
    act(() => root.unmount());
    expect(capabilityRemoval).toHaveBeenCalledWith('change', expect.any(Function));
    expect(motionRemoval).toHaveBeenCalledWith('change', expect.any(Function));
    expect(clearTimer).toHaveBeenCalledWith(eligibilityTimer);
  });
});
