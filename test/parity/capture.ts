import { type Browser, expect, type Page } from '@playwright/test';

import { type Fonts, replayFonts, verifyFonts } from './fonts';
import { appOrigin, prototypeOrigin } from './origins.mjs';
import { scenes } from './scenes';

export const seed = 0x96f03c1a;
export const clockEpoch = '2026-01-01T00:00:00.000Z';
export const pausedAt = '2026-01-02T00:00:00.000Z';
const firstFrameTime = 32;
const projectRoutes = { prototype: '/index.html#/work/findafew', app: '/projects/findafew' };
export type Viewport = { width: number; height: number; dpr: number };

const referenceMedia = [
  'portrait.jpg',
  'me-cut.webp',
  'grain.png',
  'ff-card1.jpg',
  'ff-card2.jpg',
  'ff-card1-c.jpg',
  'ff-card2-c.jpg',
  'ff/findafew.webp',
  ...['uevent', 'webster', 'chronos', 'usof', 'citywheels'].flatMap((name) => [`${name}-app.jpg`, `c-${name}.jpg`])
];

export async function requireAppAdapter(page: Page) {
  await page.addInitScript(() => localStorage.setItem('mk-experience', 'cinematic'));
  await page.goto(appOrigin, { waitUntil: 'domcontentloaded' });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const adapter = window.__cinematicTest;
          return [
            adapter?.home?.render,
            adapter?.home?.release,
            adapter?.home?.goRow,
            adapter?.project?.draw,
            adapter?.project?.toClient,
            adapter?.getState
          ].every((hook) => typeof hook === 'function');
        }),
      {
        timeout: 5000,
        message:
          'Cinematic app adapter is missing at the app origin. Implement and enable window.__cinematicTest with VITE_CINEMATIC_TEST=1 before running app parity.'
      }
    )
    .toBe(true);
}

export async function capturePage(
  browser: Browser,
  viewport: Viewport,
  fonts: Fonts,
  reference: boolean,
  project: boolean
) {
  const origin = reference ? prototypeOrigin : appOrigin;
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.dpr,
    timezoneId: 'UTC',
    locale: 'en-GB',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
    serviceWorkers: 'block'
  });
  try {
    const unexpected = await replayFonts(context, origin, fonts, reference);
    const page = await context.newPage();
    const pageErrors: string[] = [];
    const failedAssets: string[] = [];
    const fontResponses = new Map<string, Promise<Buffer>>();
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('response', (response) => {
      if (['font', 'image'].includes(response.request().resourceType()) && response.status() >= 400)
        failedAssets.push(response.url());
      if (response.request().resourceType() === 'font' && response.ok()) {
        const body = response.body();
        // Promise is awaited once the faces have decoded.
        void body.catch(() => {});
        fontResponses.set(response.url(), body);
      }
    });
    page.on('requestfailed', (request) => {
      if (['font', 'image'].includes(request.resourceType()) && request.failure()?.errorText !== 'net::ERR_ABORTED') {
        failedAssets.push(request.url());
      }
    });
    await page.clock.install({ time: new Date(clockEpoch) });
    await page.clock.pauseAt(new Date(pausedAt));
    await page.addInitScript(
      ({ initialSeed, reference }) => {
        const makeRandom = () => {
          let state = initialSeed;
          return () => {
            state = (Math.imul(1664525, state) + 1013904223) >>> 0;
            return state / 4294967296;
          };
        };
        Math.random = makeRandom();
        if (!reference) {
          window.__cinematicGrainRandom = makeRandom();
          localStorage.setItem('mk-experience', 'cinematic');
        }
      },
      { initialSeed: seed, reference }
    );
    const route = reference ? (project ? projectRoutes.prototype : '/index.html') : project ? projectRoutes.app : '/';
    await page.goto(origin + route, { waitUntil: 'load' });
    // Clock installation and pausing are separate protocol calls. Align their small
    // startup offset before driving the renderers on the shared frame times.
    const bootTime = await page.evaluate(() => performance.now());
    if (bootTime > firstFrameTime) throw new Error(`Clock boot offset is too large: ${bootTime}ms`);
    await page.clock.runFor(firstFrameTime - bootTime);
    // Allow the app to commit refs and both controllers to draw their initial frame.
    await page.clock.runFor(160);
    const adapter = scenes(page, reference);
    await adapter.ready(project);
    const fontResults = await verifyFonts(page, fonts, reference, fontResponses);
    const mediaResults = await page.evaluate(
      async (urls) => {
        const images = urls.map((url) => {
          const image = new Image();
          image.src = url;
          return image;
        });
        images.push(...Array.from(document.images).filter((image) => image.currentSrc && image.loading !== 'lazy'));
        return Promise.all(
          images.map(async (image) => {
            await image.decode();
            if (!image.naturalWidth || !image.naturalHeight) throw new Error(`Image did not decode: ${image.src}`);
            return { src: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight };
          })
        );
      },
      reference ? referenceMedia.map((name) => `/img/${name}`) : []
    );
    await page.clock.runFor(160);
    await adapter.ready(project);
    return {
      page,
      adapter,
      environment: { route, origin, bootTime, fontResults, mediaResults },
      assertHealthy: () => {
        expect(pageErrors, 'Unhandled errors during capture').toEqual([]);
        expect(failedAssets, 'Failed font and image requests during capture').toEqual([]);
        expect(unexpected, 'Unexpected external requests during capture').toEqual([]);
      }
    };
  } catch (error) {
    await context.close();
    throw error;
  }
}

export async function settledCss(page: Page) {
  return page.evaluate(() => {
    // Flush style changes to materialize CSS transitions. CSS composition uses a real
    // clock, independent of Playwright's JS clock. These checkpoints specify the
    // settled CSS phase while preserving their exact JS-rendered frame.
    document.documentElement.getBoundingClientRect();
    const animations = document
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation || animation instanceof CSSTransition);
    for (const animation of animations) {
      if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
      else {
        animation.pause();
        animation.currentTime = performance.now();
      }
    }
    return animations.length;
  });
}
