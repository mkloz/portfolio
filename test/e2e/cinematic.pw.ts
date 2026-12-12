import { expect, type Page, test } from '@playwright/test';

// Desktop visitors get the animated version; these check the paths they take through it.
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

const SETTLE_MS = 20_000;

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

/** The intro has handed over once its loader is gone. */
const settle = async (page: Page) => {
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  await expect(page.locator('.cin-loader')).toHaveCount(0, { timeout: SETTLE_MS });
};

const projectPage = (page: Page) => page.locator('.cin-pj');
const allProjects = (page: Page) => projectPage(page).getByRole('button', { name: 'All projects', exact: true });
const rowLink = (page: Page) => page.locator('.wview').first();

/** Closed: back on the film, the page gone and the scroll lock released. */
const expectClosed = async (page: Page) => {
  await expect(page).toHaveURL(/\/$/);
  await expect(projectPage(page)).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-project-open');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
};

test('the Findafew page opens and closes back to its row', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);
  await expect(projectPage(page).getByRole('heading', { level: 1, name: 'Findafew' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expectClosed(page);

  // Enter opens it again: the row's title flies into the page and focus lands on the way back.
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projects\/findafew$/);
  await expect(page.locator('.cin-pj-flight')).toHaveCount(1);
  await expect(allProjects(page)).toBeFocused({ timeout: 5_000 });

  await allProjects(page).click();
  await expectClosed(page);
  expect(errors).toEqual([]);
});

test('closing after scrolling into the page still returns focus to the row', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);
  await projectPage(page).evaluate((root, screens) => (root.scrollTop = innerHeight * screens), 1.5);
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await expectClosed(page);
  expect(errors).toEqual([]);
});

test('skip links land focus inside their section, and Back and Forward close and reopen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);

  await page.keyboard.press('Tab');
  const skip = page.getByRole('button', { name: 'Skip to the projects' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });

  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press('Enter');
  await expect(allProjects(page)).toBeFocused({ timeout: 5_000 });
  await page.goBack();
  await expectClosed(page);
  await page.goForward();
  await expect(projectPage(page)).toBeVisible();
  // Escape waits until the opening flight has landed.
  await expect(page.locator('.cin-pj-flight')).toHaveCount(0, { timeout: 5_000 });
  await page.keyboard.press('Escape');
  await expectClosed(page);
  // Closing stepped back instead of adding an entry, so Back won't reopen the page.
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Skip to contact' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cin-foot-talk a')).toBeFocused({ timeout: 5_000 });
  expect(errors).toEqual([]);
});

test('the hero menu link to the projects keeps keyboard focus', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.locator('.cin-hero-nav a', { hasText: 'Projects' }).focus();
  await page.keyboard.press('Enter');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
});

test('the version switch keeps the page both ways and is remembered', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);

  await projectPage(page).getByRole('button', { name: 'Simple version' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page).toHaveURL(/\/projects\/findafew$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');

  await page.getByRole('button', { name: 'Animated version' }).first().click();
  await settle(page);
  await expect(projectPage(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a window narrower than a desktop gets the simple version', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);

  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page.getByRole('heading', { name: 'Full-stack developer.', level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await settle(page);
  expect(errors).toEqual([]);
});

test.describe('a phone with motion on', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });

  test('gets the simple version with no switch', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Full-stack developer.', level: 1 })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
    await expect(page.getByTestId('cinematic-switch')).toHaveCount(0);
  });
});

test.describe('a desktop that asks for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('starts on the simple version and can opt in', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Full-stack developer.', level: 1 })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
    await page.getByRole('button', { name: 'Animated version' }).first().click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  });
});
