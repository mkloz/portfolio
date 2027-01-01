import './lead.css';

import { clamp, easeInOutCubic, lerp } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';
import { reducedMotion } from '@/lib/media';
import { onSecretFound, type SecretId } from '@/lib/secrets';

import { pageBusy } from './page-busy';
import { currentVersion } from './switches';

// Pressed in the list, a line leads to the thing itself (`data-secret`): a dot leaves the line, waits while the page or
// the film goes there, and flies to it. Everything else goes dark for a moment, and it rings there with a word or two
// beside it until it is found, or something else is pressed.

/** What to do there. */
export const WORDS: Partial<Record<SecretId, string>> = {
  drop: 'Knock it off',
  strum: 'Sweep across',
  face: 'Press me',
  stop: 'Kick it',
  combo: 'Three quick cuts',
  names: 'Press it',
  rain: 'Press it',
  negative: 'Press it'
};

/** The page has to stand still for this long before the dot sets off; without the thing by then, it gives up. */
const STILL_MS = 420;
const GIVES_UP_MS = 9000;
const FLIGHT_MS = 720;
/** Its way bends up by this share of its length, within these limits. */
const ARC = 0.22;
const ARC_MOST = 170;
/** How long it stays, and how often it rings. */
const STAYS_MS = 9000;
const RING_MS = 1300;
const LEAVES_MS = 460;
/** What takes several goes keeps its words until it is done. */
const TAKES_GOES: readonly SecretId[] = ['combo', 'drop', 'strum'];
/** For this long the thing is all there is light on, with this much room round it. */
const LIT_MS = 1700;
const LIT_ROOM = 14;
const LIT_ROUND = 18;
const LIT_SOFT = 18;
/** Beside anything as low as a line of text, or much wider than high, the words stand; anything else has them under it. */
const LOW = 60;
const GAP = 14;
const EDGE = 12;

let end: (() => void) | null = null;
/** The page is left, or another clue is followed. */
export const endLead = () => end?.();

/** The thing, where it can be seen and pressed now; of several, the one nearest the middle of the window. */
export function findThing(id: SecretId): HTMLElement | null {
  const [midX, midY] = [innerWidth / 2, innerHeight / 2];
  let nearest: HTMLElement | null = null;
  let least = Infinity;
  for (const thing of document.querySelectorAll<HTMLElement>(`[data-secret~="${id}"]`)) {
    const { x, y, inside } = middleOf(thing);
    if (!inside || thing.closest('[inert]')) continue;
    if (thing.checkVisibility && !thing.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    // What lets the pointer through is never what it meets there.
    const top = getComputedStyle(thing).pointerEvents === 'none' ? thing : document.elementFromPoint(x, y);
    if (!top || !(thing.contains(top) || top.contains(thing))) continue;
    const away = Math.hypot(x - midX, y - midY);
    if (away < least) [nearest, least] = [thing, away];
  }
  return nearest;
}
export function middleOf(thing: HTMLElement): Point & { readonly box: DOMRect; readonly inside: boolean } {
  const box = thing.getBoundingClientRect();
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
  return { x, y, box, inside: box.width > 0 && x > 0 && y > 0 && x < innerWidth && y < innerHeight };
}

/** Leads to it from this point of the window, or from over its top edge, on a page that was opened for it. */
export function lead(id: SecretId, from: Point | null, focus = false) {
  endLead();
  const words = WORDS[id];
  if (!words) return;
  const still = reducedMotion();
  const add = (name: string) => {
    const node = document.createElement('div');
    node.className = `lead-${name}`;
    node.setAttribute('aria-hidden', 'true');
    document.body.append(node);
    return node;
  };
  const [light, dot, ring, label] = ['light', 'dot', 'ring', 'words'].map(add);
  label.textContent = words;

  const start = from ?? { x: innerWidth / 2, y: -20 };
  const begun = performance.now();
  let scrolled = { y: window.scrollY, at: begun };
  let asked = false;
  let thing: HTMLElement | null = null;
  let left = 0;
  let there = false;
  let arrived = 0;
  let frame = 0;
  let over = false;
  /** How large the words are, which stay as they are. */
  let [wide, high] = [0, 0];

  const place = (node: HTMLElement, { x, y }: Point) => {
    node.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  };
  const placeWords = ({ x, y, box }: ReturnType<typeof middleOf>) => {
    // On something as large as the window they stand in the middle of it, under the ring.
    if (box.height > innerHeight / 2) return place(label, { x: x - wide / 2, y: y + 2 * GAP + 20 });
    const right = box.right + LIT_ROOM + GAP;
    // At the edge of a phone they stand over it instead.
    const wider = box.height <= LOW || box.width > 2 * box.height;
    const beside = wider && right + wide < innerWidth - EDGE;
    const [over, under] = [box.top - LIT_ROOM - GAP - high, box.bottom + LIT_ROOM + GAP];
    const below = over < EDGE || (!wider && under + high < innerHeight - EDGE);
    place(label, {
      x: beside ? right : clamp(x - wide / 2, EDGE, innerWidth - wide - EDGE),
      y: clamp(beside ? y - high / 2 : below ? under : over, EDGE, innerHeight - high - EDGE)
    });
  };
  const placeLight = ({ box }: ReturnType<typeof middleOf>) => {
    // A full stop is lit without the letter before it.
    const room = Math.min(LIT_ROOM, box.width / 4);
    const [wide, high] = [box.width + 2 * room, box.height + 2 * room];
    place(light, { x: box.left - room, y: box.top - room });
    Object.assign(light.style, {
      width: `${wide.toFixed(1)}px`,
      height: `${high.toFixed(1)}px`,
      borderRadius: `${Math.min(LIT_ROUND, wide / 2, high / 2).toFixed(1)}px`
    });
    light.style.setProperty('--soft', `${Math.min(LIT_SOFT, Math.min(wide, high) / 6).toFixed(1)}px`);
  };
  const arrive = () => {
    there = true;
    arrived = performance.now();
    dot.remove();
    [wide, high] = [label.offsetWidth, label.offsetHeight];
    label.dataset.on = 'true';
    if (focus) thing?.focus({ preventScroll: true });
    if (still) return;
    ring.animate(
      [
        { opacity: 0.95, scale: '0.2', easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
        { opacity: 0, scale: '1.35', offset: 0.7 },
        { opacity: 0, scale: '1.35' }
      ],
      { duration: RING_MS, iterations: Infinity }
    );
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!thing) {
      if (window.scrollY !== scrolled.y || pageBusy()) scrolled = { y: window.scrollY, at: now };
      if (now - scrolled.at < STILL_MS) return;
      thing = findThing(id);
      if (thing) {
        left = now;
        if (still) arrive();
      } else if (now - begun > GIVES_UP_MS) finish();
      else if (!asked && currentVersion() === 'simple') {
        // On a page it may stand outside the window.
        asked = true;
        document
          .querySelector(`[data-secret~="${id}"]`)
          ?.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });
      }
      return;
    }
    // It may hang and sway, or the page may move on under it.
    const middle = middleOf(thing);
    if (!thing.isConnected || !middle.inside || now - left > STAYS_MS) return finish();
    if (there) {
      place(ring, middle);
      placeWords(middle);
      // Until the light has gone, which is long before the words do.
      if (now - arrived < LIT_MS + LEAVES_MS) placeLight(middle);
      light.dataset.on = String(now - arrived < LIT_MS);
      return;
    }
    const way = clamp((now - left) / FLIGHT_MS);
    const eased = easeInOutCubic(way);
    const length = Math.hypot(middle.x - start.x, middle.y - start.y);
    const [x, y] = [lerp(start.x, middle.x, eased), lerp(start.y, middle.y, eased)];
    place(dot, { x, y: y - Math.sin(Math.PI * eased) * Math.min(ARC_MOST, length * ARC) });
    if (way === 1) arrive();
  };
  const finish = () => {
    if (over) return;
    over = true;
    end = null;
    cancelAnimationFrame(frame);
    forget();
    window.removeEventListener('pointerdown', onPress);
    window.removeEventListener('keydown', onKey);
    label.dataset.on = light.dataset.on = 'false';
    for (const node of [dot, ring]) node.remove();
    window.setTimeout(() => {
      label.remove();
      light.remove();
    }, LEAVES_MS);
  };
  const onPress = ({ target }: PointerEvent) => {
    if (!TAKES_GOES.includes(id) || (id === 'combo' && !thing?.contains(target as Node))) finish();
  };
  const onKey = ({ key }: KeyboardEvent) => {
    if (key === 'Escape') finish();
  };
  const forget = onSecretFound((found) => {
    if (found === id) finish();
  });

  end = finish;
  place(dot, start);
  if (still) dot.hidden = true;
  else if (from)
    dot.animate([{ scale: '0' }, { scale: '1' }], { duration: 260, easing: 'cubic-bezier(0.34,1.56,0.64,1)' });
  frame = requestAnimationFrame(tick);
  // The press that asked for it is over by then.
  window.setTimeout(() => {
    if (over) return;
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('keydown', onKey);
  }, 100);
}
