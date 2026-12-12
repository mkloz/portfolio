// Fails the release gate when what a visitor downloads first grows past its budget.
// Sizes are gzipped at level 9, as a CDN would serve them; budgets sit about 10% above the sizes measured on
// 12 Dec 2026, so ordinary changes pass and a real jump does not.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const BUDGET_KB = {
  'entry script': 97,
  'entry stylesheet': 22,
  'animated version script': 80,
  'animated version stylesheet': 13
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
  'animated version stylesheet': animated('.css')
};

let over = false;
for (const [label, file] of Object.entries(files)) {
  if (!file) {
    console.error(`Size budget: could not find the ${label} in ${DIST}/. Build first.`);
    process.exit(1);
  }
  const size = gzipKb(file);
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
