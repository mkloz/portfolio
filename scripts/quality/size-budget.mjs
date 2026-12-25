// Fails the release gate when what a visitor downloads first grows past its budget.
// Scripts and stylesheets count gzipped at level 9, as a CDN would serve them; pictures count at their own size,
// since they are already compressed. Budgets sit about 10% above the sizes measured on 13 Dec 2026, so ordinary
// changes pass and a real jump does not. The entry script went from 88 KB to 106 KB with React 19, whose runtime
// is about 22 KB larger gzipped; Vite 8 took the animated version's script from 73 KB to 70 KB.
// On 24 Dec 2026 it went from 88 KB to 90 KB with what every section puts into the space behind it, and on 25 Dec to
// 97 KB with the requests that go through the build, the answers to a press, and the loader that opens into the hero.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const BUDGET_KB = {
  'entry script': 117,
  'entry stylesheet': 22,
  'animated version script': 102,
  'animated version stylesheet': 12,
  'space behind the film': 9,
  'animated version pictures': 240
};

const read = (file) => readFileSync(join(DIST, file));
const gzipKb = (file) => gzipSync(read(file), { level: 9 }).length / 1024;
const html = read('index.html').toString();
const assets = readdirSync(join(DIST, 'assets')).map((name) => `assets/${name}`);
// The animated version is the lazily loaded chunk that carries its home's markup class.
const animated = (extension) =>
  assets.find((file) => file.endsWith(extension) && read(file).toString().includes('cin-home'));

const files = {
  'entry script': html.match(/<script type="module"[^>]*src="\/(assets\/[^"]+\.js)"/)?.[1],
  'entry stylesheet': html.match(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/)?.[1],
  'animated version script': animated('.js'),
  'animated version stylesheet': animated('.css'),
  // The WebGL that draws the build and what floats behind every section; it comes after the film.
  'space behind the film': assets.find((file) => file.endsWith('.js') && read(file).includes('uSpecks'))
};

// The animated version's pictures are its AVIF files; browsers without AVIF get the WebP fallbacks instead.
const pictures = assets.filter((file) => file.endsWith('.avif'));
const measured = Object.entries(files).map(([label, file]) => [label, file, file ? gzipKb(file) : 0]);
measured.push([
  'animated version pictures',
  pictures.length ? `${pictures.length} AVIF files` : undefined,
  pictures.reduce((sum, file) => sum + read(file).length / 1024, 0)
]);

let over = false;
for (const [label, file, size] of measured) {
  if (!file) {
    console.error(`Size budget: could not find the ${label} in ${DIST}/. Build first.`);
    process.exit(1);
  }
  const budget = BUDGET_KB[label];
  const fits = size <= budget;
  over ||= !fits;
  console.log(
    `${fits ? 'ok  ' : 'OVER'} ${label.padEnd(28)} ${size.toFixed(1).padStart(6)} KB of ${budget} KB  ${file}`
  );
}
if (over) {
  console.error(
    'Size budget exceeded. Shrink the change, or raise the budget in scripts/quality/size-budget.mjs with a reason.'
  );
  process.exit(1);
}
