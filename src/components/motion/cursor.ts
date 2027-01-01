import './cursor.css';

import { type GlassBox, type GlassShape, sheetShape } from '@/components/glass/glass-box';
import { cornersOf } from '@/components/glass/quad';
import { dampingFactor } from '@/lib/cinematic/easing';
import { isEgg } from '@/lib/secrets';

import { createPointerGlass, DROP } from './cursor-glass';
import { createLeans, LEAN_SIZE } from './cursor-lean';
import { DRAWN, LINKS, measure, type Measured, NONE, PANELS } from './cursor-measure';
import { createWords, type Hint, pointerNode } from './cursor-words';
import { askedToLook, lookAgain } from './look-again';

// The animated version's pointer, in the film and on the pages it opens: a dot that is the pointer, and a drop of clear
// glass that trails it. Over anything that answers to the pointer the glass takes that thing's shape (cursor-measure.ts),
// a word, a key or a whole picture, turned in space as that is, and what is under it bends at its rim (cursor-glass.ts).
// Where a click does something with a name (`data-cursor`), the dot opens into that word (cursor-words.ts). A press
// squeezes the glass, and a click sends a ring out from where it landed. Where the pointer rests on something that
// answers in a way of its own (`data-hint`), a word or two beside it says so.

/** What the glass goes to. */
const SHAPED = `${LINKS},[data-cursor],[data-hover],${PANELS}`;
/** A block of several things: between them the drop only grows. */
const BLOCKS = '.lay,.wt';
/** Controls that mark their own place: the glass does not cover them. */
const BARE = '.participant-picker [role="grid"]';
/** What runs along by itself, and carries the glass with it. */
const CARRIES = '[data-carries]';
/** The drop is smaller over reading and larger over something too big to cover, in pixels (cursor-glass.ts). */
const DROP_READING = 26;
const DROP_BIG = 62;
/** Over pictures, a pointer quicker than this lets the glass go into a large drop, and it takes the shape of the one
 * where the pointer slows to the second speed. In pixels a second. */
const LOOSE_AT = 750;
const HOLD_AT = 220;
const LOOSE_DROP = 104;
/** The word for a click stands beside a word's glass, or beside something else this small, this far away. */
const BESIDE_SIZE = [440, 60] as const;
const BESIDE_GAP = 8;
const BURSTS = 3;
/** While the page scrolls under a still pointer, how often to look again at what is under it. */
const RESCAN_MS = 48;
/** While the pointer moves about on one thing, how often to measure it again. */
const REMEASURE_MS = 90;
/** What answers the pointer may move as it does: for this long the glass goes with it. */
const ANSWERS_MS = 420;

/** Where the mouse was last seen, so the pointer is still there when another page takes over. */
let lastSeen: { x: number; y: number } | null = null;

export interface CursorScene {
  /** True when the element is part of the scene, where the custom pointer shows. */
  inScene(element: Element | null): boolean;
  pointAt?(element: Element | null, x: number, y: number): void;
  /** Asked only when no link and no labelled element is under the pointer: a word for what a click does there, true for
   * the drop to grow, or false. */
  answers(x: number, y: number, target: Element | null): string | boolean;
  /** The shape of a drawn thing under the pointer, for the glass to take; asked once a frame. */
  outline?(): GlassBox | null;
  /** What is under the pointer has glass of its own, or is text to read: no drop there, or a smaller one. */
  gives?(x: number, y: number, target: Element | null): 'glass' | 'reading' | false;
  /** A hint for something drawn rather than built of elements; an element carries its own in `data-hint`. */
  hintAt?(x: number, y: number, target: Element | null): Hint | null;
}

export interface Cursor {
  /** Follow a mouse move. */
  move(event: PointerEvent): void;
  /** A press: the glass gives, and the click sends out a ring unless motion is reduced. */
  press(reducedMotion: boolean): void;
  release(): void;
  hide(): void;
  /** Whether the dot inverts what is under it wherever it is, where the film has white and big pictures. Otherwise it
   * does so only on what answers the pointer, which may light up white: blending makes the browser draw the whole page
   * into an image of its own each frame. */
  invert(on: boolean): void;
  /** At the start of a frame, before anything is written: if the page has scrolled under a still pointer, look
   * again at what is under it. Done later in the frame, the look would make the browser lay out the page twice. */
  scan(scrollY: number, now: number, filmMoving: boolean): void;
  /** Ease the glass and any leaning button; true while something is still moving. Reads nothing from the page. */
  step(dt: number, reducedMotion: boolean): boolean;
  /** What it lies on was moved in this frame, before the step: the glass stays exactly on it. */
  follow(): void;
  /** Moves what draws the pointer into another element: a dialog is over everything outside it. */
  stand(host: HTMLElement): void;
  /** The glass as it was last drawn, or null while it is away: for a scene that shows something only inside it. */
  glass(): GlassShape | null;
  dispose(): void;
}

export function createCursor(dot: HTMLElement | null, ring: HTMLElement | null, scene: CursorScene): Cursor {
  const layer = ring?.parentElement ?? null;
  const pointer = { x: lastSeen?.x ?? -100, y: lastSeen?.y ?? -100, in: !!lastSeen };
  const glass = createPointerGlass(ring, pointer);
  const leans = createLeans();
  const bursts = Array.from({ length: layer ? BURSTS : 0 }, () => pointerNode(layer, 'i', 'cin-cursor-burst'));
  const words = createWords(layer, pointer);
  /** What the glass takes the shape of, and where that is. */
  let shaped: HTMLElement | null = null;
  let on: Measured | null = null;
  let measured = 0;
  /** When it came to what it is on, and whether that may still be moving for it. */
  let arrived = 0;
  let settling = false;
  /** What it is on runs along by itself. */
  let carried = false;
  /** When the box was last seen where the scroll carried it. */
  let looked = 0;
  /** How wide the drop is while it has no shape to take. */
  let free = DROP;
  /** The pointer is on something that may be white. */
  let answered = false;
  /** It is on an easter egg, whose glass has a tint. */
  let egg = false;
  const mark = (next: boolean) => {
    if (egg !== next) ring?.classList.toggle('is-egg', (egg = next));
  };
  /** Neither the dot nor the glass is wanted here. */
  let quiet = false;
  /** The pointer's own speed, smoothed, and whether it is too quick for the glass to hold a picture. */
  const quick = { x: pointer.x, y: pointer.y, speed: 0, loose: false };
  let labelled: HTMLElement | null = null;
  let scanned = { y: 0, at: 0 };
  let rescanOnRest = pointer.in;
  let nextBurst = 0;
  let inverting = false;
  let inverted = false;

  const placeDot = () => {
    if (dot) dot.style.translate = `${pointer.x}px ${pointer.y}px`;
  };
  placeDot();
  const show = (shown: boolean) => {
    for (const node of [dot, ring]) if (node) node.style.opacity = shown ? '1' : '0';
  };
  /** Goes where the thing it is on has gone since it was measured, and says how far that was. */
  const ride = () => {
    if (!shaped || !on) return 0;
    const { box, part, corner } = on;
    let to: GlassBox;
    if (box.corners) {
      const [corners, before] = [cornersOf(part), box.corners];
      if (corners.every(({ x, y }, i) => x === before[i].x && y === before[i].y)) return 0;
      to = sheetShape(corners, box.radius);
      on = { ...on, box: to };
    } else {
      const { left, top } = part.getBoundingClientRect();
      const lean = leans.of(shaped);
      const now = { x: left - lean.x, y: top - lean.y };
      if (now.x === corner.x && now.y === corner.y) return 0;
      to = { ...box, x: box.x + now.x - corner.x, y: box.y + now.y - corner.y };
      on = { box: to, part, corner: now };
    }
    glass.carry(box, to);
    return Math.hypot(to.x - box.x, to.y - box.y);
  };
  /** Everything here that reads the page comes before what writes to it. */
  const aim = (element: Element | null, rescan = false) => {
    scene.pointAt?.(element, pointer.x, pointer.y);
    const under = element?.closest<HTMLElement>(LINKS) ?? null;
    const marked = element?.closest<HTMLElement>('[data-cursor]') ?? null;
    // A link inside a labelled element is still a link.
    labelled = marked && !(under && under !== marked && marked.contains(under)) ? marked : null;
    const reply = labelled || under ? false : scene.answers(pointer.x, pointer.y, element);
    const next = labelled?.dataset.cursor ?? (typeof reply === 'string' ? reply : '');
    const bare = !!element?.closest(BARE);
    quiet = !!element?.closest(NONE);
    const given = under || labelled ? false : (scene.gives?.(pointer.x, pointer.y, element) ?? false);
    // The film draws the glass on some of its pictures itself, as part of them.
    const drawn = given === 'glass' || !!element?.closest(DRAWN);
    const over = bare || quiet || given || drawn ? null : (element?.closest<HTMLElement>(SHAPED) ?? null);
    // A thing can change its size once it is pointed at, so it is measured again now and then.
    const now = performance.now();
    if (over !== shaped || rescan || now - measured > REMEASURE_MS) {
      measured = now;
      if (over !== shaped) {
        arrived = now;
        settling = !!over;
        carried = !!over?.closest(CARRIES);
      }
      shaped = over;
      on = over && measure(over, leans.of(over));
    }
    const large = !!over || !!reply || !!element?.closest(BLOCKS);
    free = quiet || drawn ? 0 : bare || given ? DROP_READING : large ? DROP_BIG : DROP;
    answered = free !== DROP;
    leans.aim(under, pointer, rescan);
    // What a click does is said beside a word, not over it.
    const small = next && labelled ? labelled.getBoundingClientRect() : null;
    const { box } = on ?? {};
    const beside =
      next && box?.kind === 'word'
        ? { x: box.x + box.width / 2 + BESIDE_GAP, y: box.y }
        : small && small.width <= BESIDE_SIZE[0] && small.height <= BESIDE_SIZE[1]
          ? { x: small.right + BESIDE_GAP, y: small.top + small.height / 2 }
          : null;
    // The ribbons of the skills are one too, and are drawn: there the scene only says true.
    mark(isEgg(element) || reply === true);
    words.say(next);
    // On something drawn that has a shape, what is drawn there is read.
    words.stand(beside, !!reply && !!scene.outline?.());
    // A link says only what is its own.
    const hinted = next ? null : (element?.closest<HTMLElement>('[data-hint]') ?? null);
    words.hint(
      hinted && (!under || under.contains(hinted))
        ? { key: hinted.dataset.hintKey ?? hinted.dataset.hint ?? '', words: hinted.dataset.hint ?? '' }
        : next || under
          ? null
          : (scene.hintAt?.(pointer.x, pointer.y, element) ?? null)
    );
  };
  const leave = () => {
    words.dropHint();
    scene.pointAt?.(null, pointer.x, pointer.y);
    labelled = shaped = on = null;
    settling = carried = false;
    mark(false);
    free = DROP;
    quiet = answered = false;
    words.say('');
    dot?.classList.remove('is-pressed', 'is-quiet');
    leans.aim(null, pointer);
  };

  const step = (dt: number, reducedMotion: boolean) => {
    const outline = on?.box ?? (pointer.in ? (scene.outline?.() ?? null) : null);
    // Round a word the glass is pointer enough, and the dot would only stand on the letters.
    // A link reaches a little farther than its glass, and there the dot is all there is of the pointer.
    const worded =
      outline?.kind === 'word' &&
      outline.width <= LEAN_SIZE[0] &&
      outline.height <= LEAN_SIZE[1] &&
      Math.abs(pointer.x - outline.x) <= outline.width / 2 &&
      Math.abs(pointer.y - outline.y) <= outline.height / 2;
    dot?.classList.toggle('is-quiet', quiet || worded);
    if (inverted !== (inverting || answered || !!outline)) {
      inverted = !inverted;
      for (const node of [dot, ...bursts]) node?.classList.toggle('is-invert', inverted);
    }
    const picture = outline?.kind === 'picture' && outline.height > LOOSE_DROP;
    if (dt > 0) {
      const speed = Math.hypot(pointer.x - quick.x, pointer.y - quick.y) / dt;
      quick.speed += (speed - quick.speed) * dampingFactor(dt, speed > quick.speed ? 30 : 14);
      quick.x = pointer.x;
      quick.y = pointer.y;
    }
    quick.loose = picture && !reducedMotion && quick.speed > (quick.loose ? HOLD_AT : LOOSE_AT);
    const goal = {
      held: quick.loose ? null : outline,
      lean: leans.under(shaped),
      drop: quick.loose ? LOOSE_DROP : free,
      loose: quick.loose
    };
    return glass.step(goal, dt, reducedMotion) || quick.loose;
  };

  return {
    move(event) {
      // Whatever is read is read before this handler writes anything, so the browser has no style work to do for it.
      scanned = { y: window.scrollY, at: event.timeStamp };
      const entered = !pointer.in;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const element = event.target instanceof Element ? event.target : null;
      lastSeen = { x: pointer.x, y: pointer.y };
      pointer.in = scene.inScene(element);
      if (entered) glass.enter();
      if (pointer.in) aim(element);
      else leave();
      words.move();
      show(pointer.in);
      placeDot();
    },
    press(reducedMotion) {
      if (!pointer.in) return;
      words.press();
      dot?.classList.add('is-pressed');
      glass.press();
      if (reducedMotion || !bursts.length) return;
      const burst = bursts[nextBurst++ % bursts.length];
      burst.style.translate = `${pointer.x}px ${pointer.y}px`;
      burst.animate(
        [
          { opacity: 0.9, scale: '0.25' },
          { opacity: 0, scale: '1.8' }
        ],
        { duration: 560, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
      );
    },
    release() {
      dot?.classList.remove('is-pressed');
    },
    hide() {
      lastSeen = null;
      pointer.in = false;
      show(false);
      leave();
    },
    invert(on) {
      inverting = on;
    },
    scan(scrollY, now, scrolling) {
      const filmMoving = askedToLook() || scrolling;
      const scrolled = scrollY !== scanned.y;
      // The spring keeps moving the images after native scroll stops. Always check the final frame.
      if (!pointer.in || (!filmMoving && !rescanOnRest && !scrolled)) {
        looked = 0;
        if (settling) {
          // One look more than the time says, so that the last one finds it at rest.
          settling = carried || now - arrived < ANSWERS_MS;
          if (pointer.in) ride();
          // By now it has the size and the place it answers with.
          if (pointer.in && !settling && shaped) on = measure(shaped, leans.of(shaped));
        }
        return;
      }
      // The glass rides on a thing that the scroll carries along. Carried off quickly, that slips out of the glass as it
      // would from under a quick pointer.
      const far = ride();
      if (looked && now > looked) quick.speed = Math.max(quick.speed, (far * 1000) / (now - looked));
      looked = now;
      // This look comes before the frame draws the new scroll position, so a jump needs one more look after it.
      rescanOnRest = filmMoving || scrolled;
      if (filmMoving && now - scanned.at <= RESCAN_MS) return;
      scanned = { y: scrollY, at: now };
      const element = document.elementFromPoint(pointer.x, pointer.y);
      pointer.in = scene.inScene(element);
      if (pointer.in) aim(element, true);
      else leave();
      show(pointer.in);
    },
    step(dt, reducedMotion) {
      // The word can change while the pointer rests, as Copy does to Copied.
      if (labelled) words.say(labelled.dataset.cursor ?? '');
      const moving = [leans.step(dt, reducedMotion), step(dt, reducedMotion)].some(Boolean);
      words.step();
      return moving || rescanOnRest || settling;
    },
    follow() {
      ride();
    },
    glass: () => (pointer.in ? glass.shape() : null),
    stand(host) {
      if (ring?.parentElement === host) return;
      for (const node of [ring, dot, ...bursts, ...words.nodes]) if (node) host.append(node);
      lookAgain();
    },
    dispose() {
      words.dropHint();
      for (const node of [...words.nodes, ...bursts]) node.remove();
      glass.dispose();
      leans.dispose();
    }
  };
}
