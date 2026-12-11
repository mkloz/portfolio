import { mkdir, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

import { googleStylesheet, woff2URLs } from './font-source.mjs';

const directory = resolve('temp/cinematic/parity/source-fonts');
const userAgent =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

async function fetchBytes(url) {
  const response = await fetch(url, { headers: { 'User-Agent': userAgent } });
  if (!response.ok) throw new Error(`${response.status} fetching ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

await mkdir(directory, { recursive: true });
const css = (await fetchBytes(googleStylesheet)).toString();
const urls = woff2URLs(css);
if (!urls.length) throw new Error('Google Fonts CSS did not include WOFF2 sources.');
const assets = await Promise.all(
  urls.map(async (url) => {
    const name = basename(new URL(url).pathname);
    await writeFile(resolve(directory, name), await fetchBytes(url));
    return [url, name];
  })
);
await writeFile(resolve(directory, 'prototype.css'), css);
await writeFile(
  resolve(directory, 'parity-fonts.json'),
  JSON.stringify(
    {
      cssUrl: googleStylesheet,
      cssFile: 'prototype.css',
      binaries: Object.fromEntries(assets)
    },
    null,
    2
  )
);
console.log(`Cached ${urls.length} Google Fonts WOFF2 files in ${directory}`);
