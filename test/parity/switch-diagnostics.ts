import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

import { settledCss } from './capture';

const tabLimit = 24;

export async function verifySwitchControl(page: Page) {
  const controls = page.getByTestId('cinematic-switch');
  const initialIndex = await controls.evaluateAll((nodes) =>
    nodes.findIndex((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      const centerX = x + width / 2;
      const centerY = y + height / 2;
      if (!width || !height || centerX < 0 || centerX >= innerWidth || centerY < 0 || centerY >= innerHeight) {
        return false;
      }
      for (let ancestor: Element | null = node; ancestor; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor);
        if (style.visibility !== 'visible' || Number(style.opacity) === 0) return false;
      }
      return true;
    })
  );
  if (initialIndex < 0) throw new Error('No Cinematic switch is visible in the initial viewport.');
  const control = controls.nth(initialIndex);
  await expect(control).toBeVisible();
  await expect(control).toHaveAccessibleName('View without motion');
  const name = await control.ariaSnapshot();
  const [rootRole] = name.split('\n', 1);
  expect(rootRole, 'The motion switch control must expose a button or switch role').toMatch(/^- (button|switch)\b/);
  let reachedByTab = false;
  for (let presses = 0; presses < tabLimit && !reachedByTab; presses++) {
    await page.keyboard.press('Tab');
    reachedByTab = await control.evaluate((node) => node === document.activeElement);
  }
  expect(reachedByTab, `The motion switch must receive focus within ${tabLimit} Tab presses`).toBe(true);
  await expect.poll(() => control.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
  const box = await control.boundingBox();
  if (!box) throw new Error('Cinematic switch has no visible bounds.');
  const hit = await control.evaluate((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return node.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });
  expect(hit, 'Switch center is reachable by pointer').toBe(true);
  return { control, box, name };
}

export async function measureSwitch(page: Page, directory: string) {
  const { control, box, name } = await verifySwitchControl(page);
  await settledCss(page);
  await mkdir(directory, { recursive: true });
  const visible = await page.screenshot({ animations: 'allow' });
  const previousStyle = await control.getAttribute('style');
  let hidden: Buffer;
  try {
    await control.evaluate((node) => (node as HTMLElement).style.setProperty('visibility', 'hidden', 'important'));
    hidden = await page.screenshot({ animations: 'allow' });
  } finally {
    await control.evaluate((node, style) => {
      if (style === null) node.removeAttribute('style');
      else node.setAttribute('style', style);
    }, previousStyle);
  }
  const a = PNG.sync.read(visible);
  const b = PNG.sync.read(hidden);
  let pixels = 0;
  let outsideBox = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const offset = (y * a.width + x) * 4;
      if (a.data.readUInt32LE(offset) === b.data.readUInt32LE(offset)) continue;
      pixels++;
      if (
        x < Math.floor(box.x) ||
        x >= Math.ceil(box.x + box.width) ||
        y < Math.floor(box.y) ||
        y >= Math.ceil(box.y + box.height)
      )
        outsideBox++;
    }
  }
  await Promise.all([
    writeFile(join(directory, 'switch-visible.png'), visible),
    writeFile(join(directory, 'switch-hidden.png'), hidden),
    writeFile(join(directory, 'switch-diagnostics.json'), JSON.stringify({ box, name, pixels, outsideBox }, null, 2))
  ]);
}
