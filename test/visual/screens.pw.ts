import { expect, type Page, test } from '@playwright/test';

// Build against build. Run first against the base build with --update-snapshots=all to take its screens, then
// against the change to compare; scripts/quality/visual-diff.mjs does both.

// The grain and the pointer move on their own, so they stay out of the pictures.
const HIDE = '.cin-home-grain, .cin-cursor-dot, .cin-cursor-ring, .cin-pj-cursor { visibility: hidden !important; }';
// A pixel counts as changed only past this colour difference, on Playwright's 0 to 1 scale.
const PIXEL = 0.1;
// The share of a screen that may change. The simple pages hold still, so one moved heading shows; the film's
// quiet screens allow a little for timing; the screens that keep moving (the build drawing, the skills
// drifting, the project features) allow a little more than their measured noise.
const SIMPLE = 0.0005;
const STILL = 0.002;
const MOVING: Record<string, number> = {
  'home-3000': 0.01,
  'home-24000': 0.06,
  'home-27000': 0.04,
  'project-3.2': 0.015,
  'project-4.5': 0.015
};
// The paragraph halfway through and fully lit, then the growing and open Skills card, skills and footer.
const HOME_SCROLL = [0, 600, 1500, 3000, 6000, 9000, 12000, 17200, 21000, 22300, 23400, 24200, 24900, 28400, 31400];
const PROJECT_SCREENS = [0, 0.8, 1.7, 2.25, 3.2, 4.5];
const SETTLE_MS = 7_000;
const STEP_MS = 1_800;

const match = async (page: Page, name: string, fullPage = false) => {
  const picture = await page.screenshot({ fullPage, animations: 'disabled' });
  expect.soft(picture).toMatchSnapshot(`${name}.png`, {
    threshold: PIXEL,
    maxDiffPixelRatio: MOVING[name] ?? (name.startsWith('simple-') ? SIMPLE : STILL)
  });
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript((css) => {
    addEventListener('DOMContentLoaded', () =>
      document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
    );
  }, HIDE);
});

test.describe('the simple version on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  for (const [path, name] of [
    ['/', 'simple-home'],
    ['/projects/findafew', 'simple-findafew'],
    ['/projects/uevent', 'simple-uevent']
  ]) {
    test(name, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(3_500);
      // Lazy pictures load only near the screen, so walk the page as a visitor would, then wait for them.
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
          scrollTo(0, y);
          await new Promise((settle) => setTimeout(settle, 80));
        }
        scrollTo(0, 0);
      });
      // Pictures in hidden panels never load, so only those on show count.
      await page.waitForFunction(
        () => [...document.images].every((image) => image.complete || !image.checkVisibility()),
        undefined,
        { timeout: 15_000 }
      );
      await page.waitForTimeout(500);
      await match(page, name, true);
    });
  }
});

test.describe('the animated version on a desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the film', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(SETTLE_MS);
    for (const y of HOME_SCROLL) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(STEP_MS);
      await match(page, `home-${y}`);
    }
  });

  test('the Findafew page', async ({ page }) => {
    await page.goto('/projects/findafew');
    await page.waitForTimeout(SETTLE_MS);
    for (const screens of PROJECT_SCREENS) {
      await page.locator('.cin-pj').evaluate((root, at) => (root.scrollTop = at * innerHeight), screens);
      await page.waitForTimeout(STEP_MS);
      await match(page, `project-${screens}`);
    }
  });
});
