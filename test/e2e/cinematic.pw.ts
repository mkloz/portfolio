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

test('the Findafew page opens and closes back to its row', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);
  await expect(projectPage(page).getByRole('heading', { level: 1, name: 'Findafew' })).toBeVisible();

  // Escape closes to the reel, with focus on the row's link.
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/);
  await expect(projectPage(page)).toHaveCount(0, { timeout: 5_000 });
  const rowLink = page.locator('.wview').first();
  await expect(rowLink).toBeFocused();

  // Enter opens it again; the title flies in and focus lands on the way back.
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projects\/findafew$/);
  await expect(allProjects(page)).toBeFocused({ timeout: 5_000 });

  // All projects closes it too.
  await allProjects(page).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(rowLink).toBeFocused({ timeout: 5_000 });
  expect(errors).toEqual([]);
});

test('the version switch keeps the page both ways', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);

  await projectPage(page).getByRole('button', { name: 'Simple version' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page).toHaveURL(/\/projects\/findafew$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
  expect(await page.evaluate(() => localStorage.getItem('mk-experience'))).toBe('classic');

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
