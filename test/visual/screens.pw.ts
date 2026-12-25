import { expect, type Page, test } from '@playwright/test';

import { beatAt } from '../../src/lib/cinematic/score';
import { HOME_SCROLL_UNIT } from '../../src/lib/cinematic/timeline';

// Build against build. Run first against the base build with --update-snapshots=all to take its screens, then
// against the change to compare; scripts/quality/visual-diff.mjs does both.
//
// The page's clock is in our hands: it stands still from before the page loads and moves only when a test runs it on.
// So a scene that never rests is caught at the same moment in both builds, and is compared like one that does.

// Half past ten in the morning, London time: the pages show a clock, and drawings take their time from it.
const START = Date.UTC(2027, 0, 15, 10, 30);
// A frame every 48 ms of the page's time. The springs are the same with it, and there is a third of the drawing.
const FRAME_MS = 48;
// A breath of real time, for what the browser does by itself: decoding, observers, layout.
const BREATH_MS = 120;
// The still grain and the moving one, a pattern finer than any change worth finding.
const HIDE = '.cin-home-grain, body::after { display: none !important; }';
// The film from top to foot, by its score: a beat, and how far along it. Each scene, and the turns between them.
const FILM: readonly (readonly [name: string, beat: string, share: number])[] = [
  ['hero', 'top', 0],
  ['gather', 'gather', 0.5],
  ['fly', 'fly', 0.5],
  ['reel', 'work', 0],
  ['reel-turned', 'work', 0.5],
  ['drop', 'drop', 0.8],
  ['wave', 'splash', 0.25],
  ['wave-out', 'splash', 0.45],
  ['reading', 'read', 0.5],
  ['arrive', 'arrive', 0.5],
  ['app', 'stands', 0.5],
  ['apart', 'apart', 0.5],
  ['layers', 'layers', 0.5],
  ['enter', 'enter', 0.6],
  ['matching', 'match', 0.5],
  ['matched', 'few', 0],
  ['turns', 'turns', 0.5],
  ['word', 'word', 0.4],
  ['ribbons', 'ribbons', 0.5],
  ['skills', 'skills', 0.5],
  ['fall', 'fall', 0.4],
  ['to-photo', 'contact', 0.4],
  ['footer', 'contact', 1]
];
// A page is gone down by this much of the window at a time, so nothing falls between two screens.
const SCREEN = 0.92;

/** Opens a page with its clock held, in one version of the site, past the intro of the simple one. */
const open = async (page: Page, path: string, version: 'cinematic' | 'classic') => {
  let loading = 0;
  page.on('request', () => loading++);
  page.on('requestfinished', () => loading--);
  page.on('requestfailed', () => loading--);

  await page.clock.install({ time: START });
  await page.clock.pauseAt(START + 1000);
  await page.addInitScript(
    ({ version, frame, css }) => {
      let seed = 7;
      Math.random = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
      window.requestAnimationFrame = (draw) => window.setTimeout(() => draw(performance.now()), frame);
      window.cancelAnimationFrame = (id) => window.clearTimeout(id);
      localStorage.setItem('mk-experience', version);
      sessionStorage.setItem('mk-intro', 'seen');
      addEventListener('DOMContentLoaded', () =>
        document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
      );
    },
    { version, frame: FRAME_MS, css: HIDE }
  );

  /** Lets everything asked for arrive, and then runs the page's clock on. */
  const run = async (ms: number) => {
    await page.waitForTimeout(BREATH_MS);
    await expect.poll(() => loading, { timeout: 30_000 }).toBe(0);
    await page.waitForTimeout(BREATH_MS);
    await page.clock.runFor(ms);
  };
  await page.goto(path);
  for (let step = 0; step < 12; step++) await run(100);
  await run(version === 'cinematic' && path === '/' ? 4000 : 2600);

  /**
   * Stands at a place and compares the window with the base's, once what the scroll set off has settled. Never the whole
   * page at once: that resizes it, and what is drawn again for the new size waits for a clock that stands. Transitions
   * and animations of CSS keep the computer's time, so what is under way is brought to its end, and what goes on for
   * ever to its start; the ones that follow the scroll stay.
   */
  return async (top: number, name: string) => {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
    await run(700);
    await run(900);
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        if (animation.timeline !== document.timeline) continue;
        if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
        else animation.cancel();
      }
    });
    await page.waitForTimeout(BREATH_MS);
    expect.soft(await page.screenshot()).toMatchSnapshot(`${name}.png`, { threshold: 0.06, maxDiffPixelRatio: 0.0002 });
  };
};

/** Goes down a page a screen at a time, comparing each. */
const walk = async (page: Page, path: string, version: 'cinematic' | 'classic', name: string) => {
  const stand = await open(page, path, version);
  const [height, screen] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
  for (let top = 0, i = 0; top < height; top += Math.floor(screen * SCREEN), i++) await stand(top, `${name}-${i}`);
};

test.describe('the simple version on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('phone-home', ({ page }) => walk(page, '/', 'classic', 'phone-home'));
  test('phone-findafew', ({ page }) => walk(page, '/projects/findafew', 'classic', 'phone-findafew'));
  test('phone-uevent', ({ page }) => walk(page, '/projects/uevent', 'classic', 'phone-uevent'));
});

test.describe('the simple version on a desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('simple-home', ({ page }) => walk(page, '/', 'classic', 'simple-home'));
  // It has the most of everything: a gallery with filters, recordings and tools.
  test('simple-uevent', ({ page }) => walk(page, '/projects/uevent', 'classic', 'simple-uevent'));
});

test.describe('the animated version', () => {
  // The smallest window that the film fills, more or less: the software that draws WebGL here pays by the pixel.
  test.use({ viewport: { width: 1120, height: 700 } });

  test('film', async ({ page }) => {
    const stand = await open(page, '/', 'cinematic');
    for (const [name, beat, share] of FILM)
      await stand(Math.round(beatAt(beat, share) * HOME_SCROLL_UNIT), `film-${name}`);
  });

  test('motion-uevent', ({ page }) => walk(page, '/projects/uevent', 'cinematic', 'motion-uevent'));
});
