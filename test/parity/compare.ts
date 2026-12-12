import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

import { settledCss, type Viewport } from './capture';

export const threshold = 0.1;
export const maxRatio = 0.005;

export function createComparison(directory: string, viewport: Viewport) {
  const results: Array<Record<string, unknown>> = [];
  return {
    async capture(name: string, reference: Page, candidate: Page, detail: Record<string, unknown>) {
      const cssAnimations = await Promise.all([settledCss(reference), settledCss(candidate)]);
      const [before, after] = await Promise.all(
        [reference, candidate].map((page) => page.screenshot({ animations: 'allow', fullPage: false, scale: 'device' }))
      );
      const a = PNG.sync.read(before);
      const b = PNG.sync.read(after);
      const { width, height } = viewport;
      expect([a.width, a.height, b.width, b.height], `${name} frame sizes`).toEqual([width, height, width, height]);
      const diff = new PNG({ width, height });
      const pixels = pixelmatch(a.data, b.data, diff.data, width, height, { threshold, includeAA: true });
      const ratio = pixels / (width * height);
      results.push({ ...detail, name, cssAnimations, pixels, ratio, pass: ratio <= maxRatio });
      await mkdir(directory, { recursive: true });
      await Promise.all([
        writeFile(join(directory, `${name}-prototype.png`), before),
        writeFile(join(directory, `${name}-candidate.png`), after),
        writeFile(join(directory, `${name}-diff.png`), PNG.sync.write(diff))
      ]);
    },
    async report(metadata: Record<string, unknown>) {
      await mkdir(directory, { recursive: true });
      const path = join(directory, 'report.json');
      await writeFile(
        path,
        JSON.stringify({ viewport, threshold, includeAA: true, maxRatio, ...metadata, results }, null, 2)
      );
      const failures = results.filter((result) => !result.pass);
      const worst = Math.max(0, ...results.map((result) => Number(result.ratio)));
      console.log(
        `${viewport.width}x${viewport.height}: ${results.length} raw comparisons, ${failures.length} over 0.5%, worst ${(100 * worst).toFixed(4)}% (${path})`
      );
      expect(
        failures.map(({ name, pixels, ratio }) => ({ name, pixels, ratio })),
        `Raw parity failures. See ${path}`
      ).toEqual([]);
    }
  };
}
