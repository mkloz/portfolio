import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import type { BrowserContext, Page } from '@playwright/test';

import { googleStylesheet, woff2URLs } from './font-source.mjs';

const probes = {
  Anton: [400],
  'Archivo Black': [400],
  'DM Sans': [300, 400, 500, 600, 700],
  'JetBrains Mono': [400, 500, 600],
  Newsreader: [300, 400]
};
type Family = keyof typeof probes;
type Manifest = {
  cssUrl: string;
  cssFile: string;
  binaries: Record<string, string>;
  appFamilies?: Record<Family, string>;
};

const hash = (body: Buffer) => createHash('sha256').update(body).digest('hex');

export async function readFonts(prototypeOnly: boolean) {
  const path = resolve(
    prototypeOnly
      ? 'temp/cinematic/parity/source-fonts/parity-fonts.json'
      : 'test/parity/font-fixtures/parity-fonts.json'
  );
  const manifest = JSON.parse(
    await readFile(path, 'utf8').catch(() => {
      const help = prototypeOnly
        ? 'Run node test/parity/prepare-prototype-fonts.mjs first.'
        : 'Package 3 must supply the tracked Cinematic assets.';
      throw new Error(`Missing font parity manifest at ${path}. ${help}`);
    })
  ) as Manifest;
  if (manifest.cssUrl !== googleStylesheet)
    throw new Error('Font manifest CSS URL differs from the approved prototype.');
  const manifestRoot = await realpath(dirname(path));
  const fontRoot = prototypeOnly ? manifestRoot : await realpath(resolve('src/assets/cinematic/fonts'));
  async function readAsset(root: string, name: string) {
    const file = await realpath(resolve(root, name));
    const child = relative(root, file);
    if (!child || child === '..' || child.startsWith(`..${sep}`) || isAbsolute(child)) {
      throw new Error(`Font fixture asset must be inside its expected directory: ${name}`);
    }
    return readFile(file);
  }
  const css = (await readAsset(manifestRoot, manifest.cssFile)).toString();
  const urls = woff2URLs(css);
  if (!urls.length || urls.length !== Object.keys(manifest.binaries).length) {
    throw new Error('Font replay CSS and binary manifest must reference the same WOFF2 resources.');
  }
  const assets = new Map(
    await Promise.all(
      urls.map(async (url: string) => {
        const name = manifest.binaries[url];
        if (!name) throw new Error(`No manifest WOFF2 file for ${url}`);
        const body = await readAsset(fontRoot, name);
        if (body.subarray(0, 4).toString() !== 'wOF2') throw new Error(`Invalid WOFF2 file: ${name}`);
        return [url, body] as const;
      })
    )
  );
  return { css, assets, appFamilies: manifest.appFamilies };
}

export type Fonts = Awaited<ReturnType<typeof readFonts>>;

export async function replayFonts(context: BrowserContext, origin: string, fonts: Fonts, reference: boolean) {
  const unexpected: string[] = [];
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    if (reference && url === googleStylesheet) return route.fulfill({ contentType: 'text/css', body: fonts.css });
    const bytes = reference && fonts.assets.get(url);
    if (bytes)
      return route.fulfill({
        contentType: 'font/woff2',
        headers: { 'access-control-allow-origin': origin },
        body: bytes
      });
    unexpected.push(url);
    return route.abort();
  });
  return unexpected;
}

export async function verifyFonts(
  page: Page,
  fonts: Fonts,
  reference: boolean,
  responses: Map<string, Promise<Buffer>>
) {
  const entries = Object.entries(probes).flatMap(([canonical, weights]) => {
    const family = reference ? canonical : fonts.appFamilies?.[canonical as Family];
    if (!family) throw new Error(`Missing appFamilies.${canonical} in the app font manifest.`);
    return weights.map((weight) => ({ family, weight, canonical }));
  });
  const faceResults = await page.evaluate(async (faces) => {
    return Promise.all(
      faces.map(async ({ family, weight, canonical }) => {
        const request = `${weight} 36px "${family}"`;
        const sample = 'Michael Kloz · Findafew 1,275 →';
        const loaded = await document.fonts.load(request, sample);
        if (!loaded.length || loaded.some((font) => font.status !== 'loaded') || !document.fonts.check(request, sample))
          throw new Error(`Font probe fell back: ${request}`);
        const canvas = document.createElement('canvas').getContext('2d');
        if (!canvas) throw new Error('Canvas 2D is unavailable for the parity font measurements.');
        canvas.font = request;
        return { canonical, weight, width: canvas.measureText(sample).width };
      })
    );
  }, entries);
  await page.evaluate(() => document.fonts.ready.then(() => true));

  const local: Record<string, string> = {};
  const approved = new Set(Array.from(fonts.assets.values(), hash));
  for (const [url, bytes] of responses) {
    const digest = hash(await bytes);
    if (new URL(url).hostname === 'fonts.gstatic.com' && reference && !approved.has(digest)) {
      throw new Error(`Unexpected Google font bytes: ${url}`);
    }
    local[url] = digest;
  }
  if (!reference && Object.values(local).filter((digest) => approved.has(digest)).length < Object.keys(probes).length) {
    throw new Error('App did not load bytes from the Cinematic manifest for all five font families.');
  }
  return { faces: faceResults, responses: local };
}
