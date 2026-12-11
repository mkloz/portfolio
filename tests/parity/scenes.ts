import { expect, type Page } from '@playwright/test';

type Point = [number, number];
export type ReelTarget = 'title' | 'image' | 'view' | 'live' | 'source' | 'band';

declare global {
  interface Window {
    __proto: { freeze: boolean; render(time: number): void; T_END: number };
    __pj: {
      PF: { ready: boolean; p: number; ps: number; ptr: Point | null; st: HTMLElement };
      draw(now: number): void;
      toClient(x: number, y: number): Point;
      st(): { activeI: number; band: number; chov: boolean; open: string | null };
      goRow(index: number): void;
    };
  }
}

export function scenes(page: Page, reference: boolean) {
  function target(index: number, kind: ReelTarget) {
    if (reference) {
      const row = page.locator('#work .wt').nth(index);
      switch (kind) {
        case 'title':
          return row.locator('.hd b');
        case 'image':
          return index === 0 ? page.locator('#pUI') : page.locator('#work .wimg').nth(index - 1);
        case 'view':
          return row.locator('.wview');
        case 'live':
          return row.locator('a.wib');
        case 'source':
          return row.locator('button.wib');
        case 'band':
          return page.locator('#band');
      }
    }
    const row = page.getByTestId(`cinematic-reel-row-${index}`);
    switch (kind) {
      case 'title':
        return row.getByTestId('cinematic-reel-title').or(row.getByRole('heading'));
      case 'image':
        return page.getByTestId(`cinematic-reel-image-${index}`);
      case 'view':
        return row.getByRole('link', { name: /view project/i });
      case 'live':
        return row.getByRole('link', { name: /live site/i });
      case 'source':
        return row.getByRole('button', { name: /source code/i });
      case 'band':
        return page.getByTestId('cinematic-reel-band');
    }
  }

  return {
    async ready(project: boolean) {
      await expect
        .poll(
          () =>
            page.evaluate(
              ({ reference, project }) => {
                if (reference) return project ? !!window.__pj?.PF.ready : !!window.__proto;
                const hook = window.__cinematicTest;
                if (!hook) return false;
                const state = hook.getState();
                return state.ready && state.mediaReady && (!project || state.projectReady);
              },
              { reference, project }
            ),
          {
            message: reference
              ? 'Approved prototype did not finish initialization.'
              : 'Cinematic app adapter missing or unready. Expected window.__cinematicTest with real committed renderers.',
            timeout: 10_000
          }
        )
        .toBe(true);
    },
    home(time: number) {
      return page.evaluate(
        ({ reference, time }) => {
          if (reference) {
            window.__proto.render(time);
            return;
          }
          const hook = window.__cinematicTest;
          if (!hook) throw new Error('Cinematic app adapter is missing while seeking home.');
          hook.home.render(time);
        },
        { reference, time }
      );
    },
    activeRow() {
      return page.evaluate((reference) => {
        if (reference) return window.__pj.st().activeI;
        const hook = window.__cinematicTest;
        if (!hook) throw new Error('Cinematic app adapter is missing while reading the reel row.');
        return hook.getState().activeRow;
      }, reference);
    },
    diagnostics() {
      return page.evaluate((reference) => {
        if (reference) return { ...window.__pj.st(), pointer: window.__pj.PF.ptr ?? null, clock: performance.now() };
        const hook = window.__cinematicTest;
        if (!hook) throw new Error('Cinematic app adapter is missing while recording diagnostics.');
        return { ...hook.getState(), clock: performance.now() };
      }, reference);
    },
    project(screens: number) {
      return page.evaluate(
        ({ reference, screens }) => {
          const now = performance.now();
          if (!reference) {
            const hook = window.__cinematicTest;
            if (!hook) throw new Error('Cinematic app adapter is missing while seeking the project.');
            hook.project.draw(screens, now);
            return;
          }
          const project = document.querySelector<HTMLElement>('#proj');
          if (!project) throw new Error('Approved prototype project scroll container #proj is missing.');
          project.scrollTo({ top: screens * innerHeight, behavior: 'instant' });
          window.__pj.PF.ps = window.__pj.PF.p = screens / 4.9;
          window.__pj.draw(now);
        },
        { reference, screens }
      );
    },
    toClient(x: number, y: number): Promise<Point> {
      return page.evaluate(
        ({ reference, x, y }) => {
          if (reference) return window.__pj.toClient(x, y);
          const hook = window.__cinematicTest;
          if (!hook) throw new Error('Cinematic app adapter is missing while mapping project coordinates.');
          return hook.project.toClient(x, y);
        },
        { reference, x, y }
      );
    },
    referenceProjectPointer() {
      return page.evaluate(() => window.__pj.PF.ptr);
    },
    async hover(index: number, kind: ReelTarget) {
      const element = target(index, kind);
      const point = await element.evaluate((node, kind): Point => {
        const bounds = node.getBoundingClientRect();
        // The Findafew band extends beyond text and media. Stay in its empty margin.
        const x = kind === 'band' ? Math.max(bounds.left + 20, innerWidth * 0.13) : bounds.left + bounds.width / 2;
        return [x, bounds.top + bounds.height / 2];
      }, kind);
      await page.mouse.move(...point);
      if (kind === 'band' || (reference && index === 0 && kind === 'image')) {
        // The reference's live panel delegates its pointer hit to the same band region.
        await expect
          .poll(
            () =>
              page.evaluate((reference) => {
                if (reference) return window.__pj.st().band;
                const hook = window.__cinematicTest;
                if (!hook) throw new Error('Cinematic app adapter is missing while reading the reel band hit.');
                return hook.getState().hoveredBand;
              }, reference),
            {
              message: `Findafew ${kind} should hit the active band`
            }
          )
          .toBe(index);
      } else {
        await expect
          .poll(() => element.evaluate((node) => node.matches(':hover')), {
            message: `Row ${index} ${kind} should receive pointer hover`
          })
          .toBe(true);
      }
      return point;
    },
    async focus(index: number) {
      const view = target(index, 'view');
      // Establish keyboard focus-visible modality, then focus the active row's real link.
      await page.keyboard.press('Tab');
      await view.focus();
      await expect(view).toBeFocused();
      await expect.poll(() => view.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
    },
    async menu(index: number, point: Point) {
      await page.mouse.click(...point);
      await expect(target(index, 'source')).toHaveAttribute('aria-expanded', 'true');
    }
  };
}

export type Scenes = ReturnType<typeof scenes>;
