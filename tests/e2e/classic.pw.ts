import { expect, test } from '@playwright/test';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce'
});

test('mobile Classic home and project routes', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const home = await page.goto('/');
  expect(home?.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Full-stack developer.', level: 1 })).toBeVisible();
  await expect(page.getByRole('status', { name: /^Loading portfolio/ })).toHaveCount(0);
  await expect(page.getByTestId('cinematic-switch')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('classic-390x844.png') });

  const project = await page.goto('/projects/findafew');
  expect(project?.ok()).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
  expect(errors).toEqual([]);
});
