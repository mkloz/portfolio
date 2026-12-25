// Draws the picture that a link to each project shows in a chat or a feed, 1200 by 630, into public/social/.
// Run it again after a project's name, tagline or picture changes:
//   node scripts/discovery/social-cards.mjs
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

import { ME } from '../../src/data/me.ts';
import { projectSummaries } from '../../src/data/project-summaries.ts';

const root = new URL('../../', import.meta.url);
const inline = async (path, type) => `data:${type};base64,${(await readFile(new URL(path, root))).toString('base64')}`;

const FONTS = 'src/assets/cinematic/fonts/';
const [anton, sans, wide, grain] = await Promise.all([
  inline(`${FONTS}1Ptgg87LROyAm3Kz-C8.woff2`, 'font/woff2'),
  inline(`${FONTS}rP2Hp2ywxg089UriCZOIHQ.woff2`, 'font/woff2'),
  inline(`${FONTS}HTxqL289NzCGg4MzN6KJ7eW6CYyF_g.woff2`, 'font/woff2'),
  inline('src/assets/cinematic/images/grain.webp', 'image/webp')
]);
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

const card = ({ title, tagline }, picture) => `<!doctype html><style>
  @font-face { font-family: Anton; src: url(${anton}) }
  @font-face { font-family: Sans; font-weight: 200 700; src: url(${sans}) }
  @font-face { font-family: Wide; src: url(${wide}) }
  * { margin: 0; box-sizing: border-box }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #060606; color: #f2f2f2 }
  .by { position: absolute; left: 64px; top: 54px; font: 400 25px/1.25 Sans; color: #b4b4b4 }
  .by b { font-weight: 500; color: #f2f2f2 }
  h1 { position: absolute; left: 60px; bottom: 172px; font: 400 var(--size)/0.9 Anton; text-transform: uppercase; white-space: nowrap }
  p { position: absolute; left: 64px; top: 482px; width: 470px; font: 500 30px/1.28 Sans; text-wrap: balance }
  .frame { position: absolute; left: 560px; top: 92px; width: 760px; padding: 9px; border-radius: 22px; background: #1d1d1d;
    transform: perspective(1500px) rotateX(7deg) rotateY(-17deg) rotate(3deg); transform-origin: 50% 50%;
    box-shadow: 0 40px 90px #000 }
  .frame img { display: block; width: 100%; height: 448px; object-fit: cover; object-position: 0 0; border-radius: 14px }
  .shade { position: absolute; inset: 0; background: linear-gradient(90deg, #060606 41%, transparent 66%) }
  .grain { position: absolute; inset: 0; background: url(${grain}); opacity: 0.06; mix-blend-mode: screen }
</style><div class="frame"><img src="${picture}"></div><div class="shade"></div>
<div class="by"><b>${ME.name}</b><br>${ME.title}</div>
<h1 style="--size: ${Math.min(196, 1290 / title.length)}px">${escape(title)}</h1><p>${escape(tagline)}</p><div class="grain"></div>`;

const directory = fileURLToPath(new URL('public/social/', root));
await mkdir(directory, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const project of projectSummaries) {
  await page.setContent(card(project, await inline(`public${project.image}`, 'image/webp')));
  await page.evaluate(() =>
    Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode())])
  );
  await page.screenshot({ path: `${directory}${project.slug}.jpg`, type: 'jpeg', quality: 86 });
}
await browser.close();
