import { hasKeyboard } from '@/lib/media';
import { findSecret, foundSecrets, secretsFor } from '@/lib/secrets';

import { currentVersion } from './switches';

const REPOSITORY = 'https://github.com/mkloz/portfolio';
const NAME = [
  "font: 400 46px/1.15 Anton, Impact, 'Haettenschweiler', 'Arial Narrow', sans-serif",
  'color: #f2f2f2',
  'background: #000',
  'padding: 10px 18px 12px'
].join(';');
const TEXT = "font: 400 13px/1.7 'DM Sans', system-ui, sans-serif";

declare global {
  interface Window {
    kloz?: () => void;
  }
}

/** The one thing to call: what there is to find, and what has been found. */
function kloz() {
  findSecret('console');
  const found = foundSecrets();
  const list = secretsFor(currentVersion(), hasKeyboard(), found);
  console.table(list.map(({ id, clue }) => ({ clue, found: found.includes(id) ? '✓' : '' })));
  console.log('%cIt returns undefined. That is not a bug.', TEXT);
}

let greeted = false;

/** A word to whoever opens the console, once. */
export function greet() {
  if (greeted) return;
  greeted = true;
  window.kloz = kloz;
  console.log('%cMYKHAILO KLOZ', NAME);
  console.log(`%cThe source is at ${REPOSITORY}\nThere is one function to call: kloz()`, TEXT);
}
