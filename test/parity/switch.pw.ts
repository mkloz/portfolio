import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import type {} from './app-adapter';
import { capturePage, requireAppAdapter } from './capture';
import { readFonts } from './fonts';
import { measureSwitch, verifySwitchControl } from './switch-diagnostics';

test.describe('Switch diagnostic contract', () => {
  test('reaches the visible switch through preceding controls', async ({ page }) => {
    await page.setContent(`
      <a href="#content">Skip to content</a>
      <header><button>Theme</button><button data-testid="cinematic-switch">View without motion</button></header>
      <footer style="margin-top: 200vh"><button data-testid="cinematic-switch">View without motion</button></footer>
    `);
    await verifySwitchControl(page);
    await expect(page.locator('header').getByTestId('cinematic-switch')).toBeFocused();
  });

  test('rejects a visible control with the wrong accessible name', async ({ page }) => {
    await page.setContent(
      '<button data-testid="cinematic-switch" aria-label="Turn off motion">View without motion</button>'
    );
    await expect(verifySwitchControl(page)).rejects.toThrow('toHaveAccessibleName');
  });

  test('rejects a correctly labelled control skipped by Tab', async ({ page }) => {
    await page.setContent(`
      <a href="#content">Skip to content</a>
      <button data-testid="cinematic-switch" tabindex="-1">View without motion</button>
      <button>Theme</button>
    `);
    await expect(verifySwitchControl(page)).rejects.toThrow('must receive focus within 24 Tab presses');
  });

  test('rejects a labelled focusable group that contains an unrelated button', async ({ page }) => {
    await page.setContent(`
      <div data-testid="cinematic-switch" role="group" aria-label="View without motion" tabindex="0">
        <button>Unrelated action</button>
      </div>
    `);
    await expect(verifySwitchControl(page)).rejects.toThrow('must expose a button or switch role');
  });
});

for (const [width, height] of [
  [1024, 600],
  [1440, 900],
  [1920, 1080]
]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test('App experience switch diagnostics', async ({ browser, page }) => {
      await requireAppAdapter(page);
      const fonts = await readFonts(false);
      const capture = await capturePage(browser, { width, height, dpr: 1 }, fonts, false, false);
      try {
        await measureSwitch(capture.page, join('temp/cinematic/parity/app/switch', `${width}x${height}`));
        capture.assertHealthy();
      } finally {
        await capture.page.context().close();
      }
    });
  });
}
