import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { loaded, settle } from '../support';

// Automated accessibility checks on each version's main surfaces. Serious and critical findings fail.
const failures = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, impact, nodes }) => `${impact} ${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
};

// Axe counts only visible text, so let any letter roll finish before reading a name against its letters.
const lettersStill = (page: Page) =>
  page.waitForFunction(() =>
    [...document.querySelectorAll('.roll-ch')].every((letter) =>
      letter.getAnimations().every((animation) => animation.playState !== 'running')
    )
  );

test.describe('the simple version', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('home', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible();
    await loaded(page);
    expect(await failures(page)).toEqual([]);
  });

  test('a project page', async ({ page }) => {
    await page.goto('/projects/findafew');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
    await loaded(page);
    expect(await failures(page)).toEqual([]);
  });
});

test.describe('the animated version', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

  test('home, at the top and at the footer', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await lettersStill(page);
    expect(await failures(page)).toEqual([]);
    await page.getByRole('button', { name: 'Skip to contact' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.cin-foot-talk a')).toBeFocused({ timeout: 5_000 });
    await lettersStill(page);
    expect(await failures(page)).toEqual([]);
  });

  test('the Findafew page', async ({ page }) => {
    await page.goto('/projects/findafew');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
    await loaded(page);
    expect(await failures(page)).toEqual([]);
  });
});
