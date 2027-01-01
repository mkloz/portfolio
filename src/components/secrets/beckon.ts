import './lead.css';

import { reducedMotion } from '@/lib/media';
import { foundSecrets, type SecretId, SECRETS } from '@/lib/secrets';

import { findThing, middleOf, WORDS } from './lead';
import { awaited } from './page-busy';
import { cornerOpen, idling } from './switches';

// What is hidden gives itself away. Wherever something still to be found has come to rest in the window, a ring goes out
// from it; the next time a word or two beside it says what it is for. It is always the same ring, so whoever has
// answered it once knows it anywhere. Those drawn by the film show it in their own way (the loose letter of the name, the
// cut through "Skills", the ribbons).

const LOOK_MS = 500;
/** A thing has to lie still for so many looks, and nobody be pressing anything, before it calls. */
const RESTS = 3;
/** Between two calls anywhere, and how often one thing calls in a visit. */
const APART_MS = 5200;
const MOST = 4;
/** Nothing calls while the visitor is busy with something: this long after a press or a key. */
const BUSY_MS = 3500;
const RINGS_MS = 1500;
const SAYS_MS = 2600;
const LEAVES_MS = 460;
/** As far as it may drift and still lie still, in pixels. */
const STILL = 6;
/** Those that show themselves. */
const OWN_WAY: readonly SecretId[] = ['drop', 'strum'];
const GAP = 16;
const EDGE = 12;

const busy = () =>
  document.hidden ||
  idling.get() ||
  cornerOpen.get() ||
  awaited() ||
  !!document.querySelector('.cin-loader, .classic-loader, .flight, dialog[open], .find-caption');

/** Rings round the thing, with its words beside it when it has called before. Returns a way to stop. */
function call(thing: HTMLElement, words: string | null) {
  const add = (name: string) => {
    const node = document.createElement('div');
    node.className = name;
    node.setAttribute('aria-hidden', 'true');
    document.body.append(node);
    return node;
  };
  const rings = [0, 1].map(() => add('lead-ring'));
  const label = words ? add('lead-words is-call') : null;
  if (label && words) label.textContent = words;
  const wide = label?.offsetWidth ?? 0;
  const began = performance.now();
  let frame = 0;
  let over = false;
  const place = () => {
    const { x, y, box, inside } = middleOf(thing);
    if (!inside || !thing.isConnected) return stop();
    for (const ring of rings) ring.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    if (label) {
      const right = box.right + GAP;
      const beside = right + wide < innerWidth - EDGE;
      label.style.translate = `${(beside ? right : box.left - GAP - wide).toFixed(1)}px ${(y - 16).toFixed(1)}px`;
    }
    if (performance.now() - began > (label ? SAYS_MS : RINGS_MS + 260)) return stop();
    frame = requestAnimationFrame(place);
  };
  const stop = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', stop);
    for (const ring of rings) ring.remove();
    if (!label) return;
    label.dataset.on = 'false';
    window.setTimeout(() => label.remove(), LEAVES_MS);
  };
  if (!reducedMotion())
    rings.forEach((ring, i) =>
      ring.animate(
        [
          { opacity: 0, scale: '0.15' },
          { opacity: 1, scale: '0.3', offset: 0.08, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
          { opacity: 0, scale: '1.5' }
        ],
        { duration: RINGS_MS - 260, delay: i * 260, fill: 'both' }
      )
    );
  window.addEventListener('scroll', stop, { passive: true });
  place();
  if (label) requestAnimationFrame(() => (label.dataset.on = 'true'));
  return stop;
}

/** Watch for what is still to be found in the window. Returns a stop. */
export function watchThings() {
  const calls = new Map<SecretId, number>();
  const rests = new Map<SecretId, { x: number; y: number; looks: number }>();
  let last = -Infinity;
  let scrolled = window.scrollY;
  let end = () => {};
  let pressed = -Infinity;
  const onPress = () => {
    pressed = performance.now();
    end();
  };
  window.addEventListener('pointerdown', onPress, { passive: true });
  window.addEventListener('keydown', onPress, { passive: true });
  const look = () => {
    const moved = window.scrollY !== scrolled;
    scrolled = window.scrollY;
    if (moved || busy()) {
      rests.clear();
      return;
    }
    const now = performance.now();
    const found = foundSecrets();
    let next: { id: SecretId; thing: HTMLElement; called: number } | null = null;
    for (const { id } of SECRETS) {
      const called = calls.get(id) ?? 0;
      if (OWN_WAY.includes(id) || !WORDS[id] || found.includes(id) || called >= MOST) continue;
      const thing = findThing(id);
      // Pointed at, it has been noticed.
      if (!thing || thing.matches(':hover')) {
        rests.delete(id);
        continue;
      }
      const { x, y } = middleOf(thing);
      const before = rests.get(id);
      const lies = before && Math.hypot(x - before.x, y - before.y) < STILL;
      const looks = lies ? before.looks + 1 : 0;
      rests.set(id, { x, y, looks });
      // The one that has called least goes first.
      if (looks >= RESTS && (!next || called < next.called)) next = { id, thing, called };
    }
    if (!next || now - last < APART_MS || now - pressed < BUSY_MS) return;
    last = now;
    calls.set(next.id, next.called + 1);
    end = call(next.thing, next.called % 2 ? (WORDS[next.id] ?? null) : null);
  };
  const timer = window.setInterval(look, LOOK_MS);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('pointerdown', onPress);
    window.removeEventListener('keydown', onPress);
    end();
  };
}
