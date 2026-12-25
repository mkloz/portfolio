import './cursor.css';

import { boxRound, createGlass, type GlassLook, glassPath } from '@/components/glass/glass';
import { createLineRim } from '@/components/glass/line-rim';
import { type Outline, POINTS, roundPoints, smoothLine } from '@/components/glass/outline';
import {
  boxOf,
  cornersAt,
  cornersOf,
  flatten,
  isLevel,
  type Quad,
  quadMatrix,
  quadPath,
  shiftBy
} from '@/components/glass/quad';
import { clamp, dampingFactor, smoothstep } from '@/lib/cinematic/easing';
import { pull, rested, spring, strain, strainOf, strainShape } from '@/lib/cinematic/spring';
import { hintShown, hintWanted } from '@/lib/hints';

import { outlineLetters } from './letter-outline';
import { askedToLook, lookAgain } from './look-again';

// The animated version's pointer, in the film and on the pages it opens: a dot that is the pointer, and a drop of clear
// glass that trails it. Over anything that answers to the pointer the glass takes that thing's shape, a word, a key or a
// whole picture, turned in space as that is, and what is under it bends at its rim. Where a click does something with a name (`data-cursor`), the
// dot opens into that word. A press squeezes the glass, and a click sends a ring out from where it landed. Where the
// pointer rests on something that answers in a way of its own (`data-hint`), a word or two beside it says so.
const LINKS = 'a,button';
const PANELS = '.tb,.sc';
const SHAPED = `${LINKS},[data-cursor],[data-hover],${PANELS}`;
/** A block of several things: between them the drop only grows. */
const BLOCKS = '.lay,.wt';
/** What draws a pointer of its own, a cross or a mark that moves along: neither the glass nor the dot is wanted. */
const NONE = '[data-glass="none"]';
/** Controls that mark their own place: the glass does not cover them. */
const BARE = '.participant-picker [role="grid"]';
/** The part of a thing that has its shape, flat on the page or turned in space. */
const PART = '[data-glass="shape"],[data-glass="turned"]';
/** What has no shape of its own though it answers all over: only the drop, a large one. */
const SHAPELESS = '[data-glass="drop"]';
/** What runs along by itself, and carries the glass with it. */
const CARRIES = '[data-carries]';
/** A name: the glass goes round its letters, on a link that is more than its name too. */
const NAME = '[data-glass="word"],[data-glass="caps"]';
/** One in the display face, all capitals, has the glass close round its letters, with this much room (letter-outline.ts). */
const CAPS = '[data-glass="caps"]';
const CAPS_ROOM = 11;
/** Alone, the drop is this wide; over reading, smaller; over something too big to cover, larger. In pixels. */
const DROP = 40;
const DROP_READING = 26;
const DROP_BIG = 62;
/** Below this it is only the dot. */
const DROP_LEAST = 4;
/** The glass takes a shape up to this size; anything bigger only grows the drop. */
const SHAPE_MOST = [980, 640] as const;
/** A glass higher than this lies over a whole figure. */
const LARGE = 300;
/** Up to this wide a link or a button is a word: the glass is a pill, with room round it, across and down, and more for
 * a larger word. The room is where the glass bends, so the word itself stays as sharp as it was. */
const WORD_MOST = 780;
const WORD_ROOM = [15, 5] as const;
const ROOM_GROWS = 0.2;
/** What is no link and higher than this is covered up to its edges, as a picture is. */
const TALL = 190;
const PILL_MOST = 34;
/** A key, a round button or a panel of text has a little room on every side, and its own corners. */
const SOLID_ROOM = 8;
/** The glass of one thing in a list never reaches the next: it stops this far before the middle between them. */
const APART = 1;
/** How quickly the glass follows the pointer, and how it goes to a thing and takes its shape: slower, and a little past
 * it, as a drop does. */
const FOLLOW = [24, 0.74] as const;
const SETTLE = [17, 0.76] as const;
const MOULD = [14.5, 0.62] as const;
/** Round an outline the glass closes from where the pointer is: there it is this much quicker, and at the far end this
 * much slower. */
const CLOSES = [1.35, 0.78] as const;
/** The rectangle that an outline is drawn out of has corners this round, as a share of its shorter side. */
const OUT_OF = 0.3;
/** Alone, it never lets the dot out past this share of its half width. */
const DOT_STAYS = 0.6;
/** Over pictures, a pointer quicker than this lets the glass go into a large drop, and it takes the shape of the one
 * where the pointer slows to the second speed. In pixels a second. */
const LOOSE_AT = 750;
const HOLD_AT = 220;
const LOOSE_DROP = 104;
/** Quick, a drop is drawn out along its way, fully at this many of its own widths a second, at most this much. */
const FULL_SPEED = 12;
const MOST_DRAWN = 0.44;
const SURFACE = [25, 0.34] as const;
/** How the glass bends what is under it: the drop as a lens, a word only in the room round it, a picture at its rim. */
const lens = (drop: number): GlassLook => ({ depth: drop * 0.44, bend: drop * 0.17, swell: 0.1, soft: 0.4 });
const LOOSE_LENS: GlassLook = { depth: 38, bend: 17, swell: 0.05 };
const SLAB: GlassLook = { depth: 42, bend: 18, soft: 0.35 };
/** A sheet that is narrower than this bends less deep. */
const SLAB_FULL = 150;
const slab = (least: number): GlassLook => {
  const share = Math.min(1, Math.round((least / SLAB_FULL) * 10) / 10);
  return share === 1 ? SLAB : { ...SLAB, depth: SLAB.depth * share, bend: SLAB.bend * share };
};
const CLEAR_DEPTH = 9;
export const clear = (room: number): GlassLook => {
  const depth = clamp(room, 3, CLEAR_DEPTH);
  return { depth, bend: depth * 0.5 };
};
/** A thing that sways is followed closely, but its map is drawn again only for a turn this large, in radians. */
const ANGLE_STEP = 0.04;
/** A button leans by this share of the pointer's offset from its middle, at most this many pixels, across and down. */
const LEAN_SHARE = [0.2, 0.3] as const;
const LEAN_MOST = [7, 5] as const;
const LEAN_FOLLOW = 14;
const LEAN_SIZE = [440, 100] as const;
/** The word for a click stands beside a word's glass, or beside something else this small, this far away. */
const BESIDE_SIZE = [440, 60] as const;
const BESIDE_GAP = 8;
/** How long that word takes to change into another. */
const LABEL_MS = 340;
const BURSTS = 3;
/** How long the pointer rests before a hint, and the room a hint needs on the right before it changes sides. */
const HINT_REST_MS = 320;
const HINT_ROOM = 190;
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

export interface Hint {
  /** What the visitor learns by doing it: `learnHint(key)` puts the hint away for good. */
  readonly key: string;
  readonly words: string;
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
  /** What it lies on moved by itself, after the step: the glass stays exactly on it. */
  follow(): void;
  /** Moves what draws the pointer into another element: a dialog is over everything outside it. */
  stand(host: HTMLElement): void;
  /** The glass as it was last drawn, or null while it is away: for a scene that shows something only inside it. */
  glass(): GlassShape | null;
  dispose(): void;
}

/** Its middle, size and corners in the window's pixels, and how far it is turned, in radians. Drawn out along its way it
 * is an ellipse, and its radius is -1. */
export interface GlassShape {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly angle: number;
  /** Lying on something turned in space, it has that thing's corners, and the rest is the rectangle nearest to them. */
  readonly corners?: Quad;
  /** Round something of any shape, the points of its outline in the window (glass/outline.ts). */
  readonly points?: Float32Array;
}

/** The glass on a sheet turned in space, from its corners as they are seen and its own round ones. One with something
 * printed on it is a panel, and bends only as far in as its margin goes. */
export const sheetShape = (corners: Quad, radius: number, margin?: number): GlassBox => ({
  ...flatten(corners),
  corners,
  radius,
  kind: margin === undefined ? 'picture' : 'panel',
  room: margin
});

interface Lean {
  x: number;
  y: number;
  toX: number;
  toY: number;
  written: string;
}

/** What the glass is on. */
export interface GlassBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  /** A word has the glass round it, and a panel of text too; a picture is under it, up to its edges. */
  readonly kind: 'word' | 'panel' | 'picture';
  /** Between a word and the rim of its glass, where it bends. */
  readonly room?: number;
  readonly angle?: number;
  readonly corners?: Quad;
  /** The line round the thing itself, where that is no rectangle. */
  readonly outline?: Outline;
}

/** The glass round an outline, traced from what is drawn at this point of the window. */
export const outlineShape = (
  outline: Outline,
  x: number,
  y: number,
  kind: GlassBox['kind'],
  room?: number
): GlassBox => ({
  x: x + outline.left + outline.width / 2,
  y: y + outline.top + outline.height / 2,
  width: outline.width,
  height: outline.height,
  radius: Math.min(outline.width, outline.height) * OUT_OF,
  kind,
  room,
  outline
});
/** How far each point of an outline is from the rectangle it is drawn out of. */
const bulges = new WeakMap<Outline, Float32Array>();
const bulgeOf = (outline: Outline, radius: number) => {
  let bulge = bulges.get(outline);
  if (!bulge) {
    const flat = roundPoints(outline.width, outline.height, radius);
    bulges.set(outline, (bulge = outline.points.map((value, i) => value - flat[i])));
  }
  return bulge;
};

const filled = (look: CSSStyleDeclaration) =>
  !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(look.backgroundColor) || parseFloat(look.borderTopWidth) > 0;
/** Whether a link draws a shape of its own, a fill, an edge, padding or round corners, which the glass then covers
 * whole. */
const framed = (look: CSSStyleDeclaration) =>
  filled(look) ||
  look.backgroundImage !== 'none' ||
  parseFloat(look.paddingLeft) >= 6 ||
  parseFloat(look.borderTopLeftRadius) > 0;
/** A link round its text alone, so that one laid out as a wide block is not covered to the width of its column. */
const textBox = (link: HTMLElement): DOMRect => {
  const element = link.querySelector<HTMLElement>(NAME) ?? link;
  // One that shows a line at a time holds others out of sight.
  if (getComputedStyle(element).overflow !== 'visible') return element.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(element);
  const content = range.getBoundingClientRect();
  return content.width > 0 && content.height > 0 ? content : element.getBoundingClientRect();
};
/** How much of this room, across and down, a link has before half the way to the links and rows beside, over and under
 * it. */
function roomBeside(link: HTMLElement, box: DOMRect, wanted: readonly [number, number]): readonly [number, number] {
  let [across, down] = wanted;
  const list = link.closest('[data-links],[role="tablist"],nav') ?? link.parentElement;
  for (const other of list?.querySelectorAll<HTMLElement>(`${LINKS},li`) ?? []) {
    if (other === link || other.contains(link) || link.contains(other)) continue;
    const look = getComputedStyle(other);
    if (look.visibility === 'hidden') continue;
    const next = framed(look) ? other.getBoundingClientRect() : textBox(other);
    if (!next.width) continue;
    const aside = Math.max(next.left - box.right, box.left - next.right);
    const apart = Math.max(next.top - box.bottom, box.top - next.bottom);
    if (aside >= apart) across = Math.min(across, Math.max(0, aside / 2 - APART));
    else down = Math.min(down, Math.max(0, apart / 2 - APART));
  }
  return [across, down];
}

/** How far the corners are from those of the rectangle nearest to them: across and down, one after another. */
const skewOf = ({ corners, x, y, width, height, angle = 0 }: GlassBox | GlassShape) => {
  if (!corners) return new Array<number>(8).fill(0);
  const flat = cornersAt({ x, y, width, height, angle });
  return corners.flatMap((corner, i) => [corner.x - flat[i].x, corner.y - flat[i].y]);
};

export function createCursor(dot: HTMLElement | null, ring: HTMLElement | null, scene: CursorScene): Cursor {
  const layer = ring?.parentElement ?? null;
  const add = (tag: 'i' | 'span', name: string) => {
    const node = document.createElement(tag);
    node.className = name;
    node.setAttribute('aria-hidden', 'true');
    layer?.append(node);
    return node;
  };
  const pointer = { x: lastSeen?.x ?? -100, y: lastSeen?.y ?? -100, in: !!lastSeen };
  /** The glass: where its middle is, and its size and corners. */
  const at = { x: spring(pointer.x), y: spring(pointer.y) };
  const size = { width: spring(DROP), height: spring(DROP), radius: spring(DROP / 2) };
  const surface = strain();
  const turn = spring();
  /** How far each corner is from where a flat glass has it, across and down: something turned in space pulls them. */
  const skew = Array.from({ length: 8 }, () => spring());
  let skewed = false;
  /** The same for the points of an outline, and how quick each is. */
  const bulge = Array.from({ length: 2 * POINTS }, () => spring());
  const haste = new Float32Array(POINTS).fill(1);
  const points = new Float32Array(2 * POINTS);
  let bulged = false;
  let wrapped: Outline | null = null;
  let shape: GlassShape | null = null;
  const glass = createGlass(ring);
  /** Its rim. The box that bends the page stays upright round it, as the browser bends along the window's axes; this
   * turns. */
  const rim = document.createElement('i');
  ring?.append(rim);
  const lineRim = createLineRim(ring);
  /** What the glass takes the shape of, the part of it that has that shape and where it is, and its box. */
  let shaped: HTMLElement | null = null;
  let part: HTMLElement | null = null;
  let corner = { x: 0, y: 0 };
  let box: GlassBox | null = null;
  /** It holds a shape now, and is not a drop. */
  let holding = false;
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
  /** Neither the dot nor the glass is wanted here. */
  let quiet = false;
  /** The pointer's own speed, smoothed, and whether it is too quick for the glass to hold a picture. */
  const quick = { x: pointer.x, y: pointer.y, speed: 0, loose: false };
  let drawn = '';
  const leans = new Map<HTMLElement, Lean>();
  /** The button under the pointer that leans, and where its middle is without that. */
  let leaning: HTMLElement | null = null;
  const middle = { x: 0, y: 0 };
  let labelled: HTMLElement | null = null;
  let beside: { x: number; y: number } | null = null;
  let word = '';
  let scanned = { y: 0, at: 0 };
  let rescanOnRest = pointer.in;
  const bursts = Array.from({ length: layer ? BURSTS : 0 }, () => add('i', 'cin-cursor-burst'));
  const label = add('span', 'cin-cursor-label');
  const line = label.appendChild(document.createElement('span'));
  const hintNode = add('span', 'cin-cursor-hint');
  let hint: Hint | null = null;
  let hinting = false;
  let hintTimer = 0;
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
  const setWord = (next: string) => {
    if (word === next) return;
    word = next;
    // The last word stays while it closes, and one that takes the place of another steps up into it.
    if (next && label.classList.contains('is-on')) {
      const before = label.offsetWidth;
      line.textContent = next;
      const timing = { duration: LABEL_MS, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' };
      line.animate(
        [
          { transform: 'translateY(1.3em)', opacity: 0 },
          { transform: 'none', opacity: 1 }
        ],
        timing
      );
      label.animate([{ width: `${before}px` }, { width: `${label.offsetWidth}px` }], timing);
    } else if (next) line.textContent = next;
    label.classList.toggle('is-on', !!next);
    ring?.classList.toggle('is-label', !!next);
  };
  const dropHint = () => {
    window.clearTimeout(hintTimer);
    hint = null;
    hinting = false;
    hintNode.classList.remove('is-on');
  };
  const placeHint = () => {
    hintNode.style.translate = `${pointer.x}px ${pointer.y}px`;
    hintNode.classList.toggle('is-left', pointer.x > window.innerWidth - HINT_ROOM);
  };
  const aimHint = (next: Hint | null) => {
    if (!next || !hintWanted(next.key)) {
      // Shown for the last time, it stays until the pointer leaves the thing it is about.
      if (!next || !hinting || hint?.key !== next.key) dropHint();
      return;
    }
    if (hint?.key !== next.key) dropHint();
    hint = next;
    if (hinting) return;
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      // They may have done it while the hint was waiting.
      if (!hint || !pointer.in || !hintWanted(hint.key)) return;
      hinting = true;
      hintNode.textContent = hint.words;
      placeHint();
      hintNode.classList.add('is-on');
      hintShown(hint.key);
    }, HINT_REST_MS);
  };
  /** The box the glass takes, without the lean of a button: a thing with a shape of its own whole, any other link round
   * its text. Null where it has none to take. */
  const measure = (target: HTMLElement): GlassBox | null => {
    if (target.matches(SHAPELESS)) return null;
    part = target.matches(PART) ? target : (target.querySelector<HTMLElement>(`${PART},${NAME}`) ?? target);
    const look = getComputedStyle(part);
    const whole = part.getBoundingClientRect();
    const lies = part.dataset.glass === 'turned' || target.matches(PANELS) ? cornersOf(part) : null;
    if (lies && !isLevel(lies)) {
      const sheet = sheetShape(lies, parseFloat(look.borderTopLeftRadius) || 0);
      return sheet.width > SHAPE_MOST[0] || sheet.height > SHAPE_MOST[1] ? null : sheet;
    }
    const lean = leans.get(target);
    corner = { x: whole.left - (lean?.x ?? 0), y: whole.top - (lean?.y ?? 0) };
    const capitals = part.matches(CAPS) ? outlineLetters(part, look, CAPS_ROOM) : null;
    if (capitals) return outlineShape(capitals.outline, capitals.x, capitals.y, 'panel', CAPS_ROOM);
    const link = target.matches(LINKS);
    const named = part.matches(NAME);
    const solid = !named && framed(look);
    const rect = (link || named) && !solid ? textBox(part) : whole;
    if (rect.width <= 0) return null;
    // Text of any size is a word, and so is a key with something drawn on it; what holds a picture is that picture.
    const pictured = (!!part.dataset.glass && !named) || (!solid && !!part.querySelector('img,canvas'));
    const kind =
      !target.matches(PANELS) && (pictured || (!link && !named && rect.height > TALL))
        ? 'picture'
        : (link || named) && rect.width <= WORD_MOST
          ? 'word'
          : 'panel';
    const grown = Math.max(0, rect.height - 24) * ROOM_GROWS;
    const wanted =
      kind === 'picture'
        ? ([0, 0] as const)
        : solid || kind === 'panel'
          ? ([SOLID_ROOM, SOLID_ROOM] as const)
          : ([WORD_ROOM[0] + grown, WORD_ROOM[1]] as const);
    let [across, down] = link && kind !== 'picture' ? roomBeside(target, rect, wanted) : wanted;
    // Even round what has its own corners.
    if (solid) across = down = Math.min(across, down);
    const width = rect.width + 2 * across;
    const height = rect.height + 2 * down;
    if (width > SHAPE_MOST[0] || height > SHAPE_MOST[1]) return null;
    const own = (parseFloat(look.borderTopLeftRadius) || 0) * (whole.width / (part.offsetWidth || whole.width));
    const round = kind === 'word' && !solid ? Math.max(PILL_MOST, height * 0.3) : own + down;
    return {
      x: rect.left + rect.width / 2 - (lean?.x ?? 0),
      y: rect.top + rect.height / 2 - (lean?.y ?? 0),
      width,
      height,
      radius: Math.min(width / 2, height / 2, round),
      kind,
      room: solid ? down : Math.min(across, down + 3)
    };
  };
  /** Turns with the sheet it is on. */
  const rideSheet = (sheet: HTMLElement, from: GlassBox & { readonly corners: Quad }) => {
    const corners = cornersOf(sheet);
    if (corners.every(({ x, y }, i) => x === from.corners[i].x && y === from.corners[i].y)) return 0;
    const to = sheetShape(corners, from.radius);
    box = to;
    if (holding) {
      at.x.value += to.x - from.x;
      at.y.value += to.y - from.y;
      size.width.value += to.width - from.width;
      size.height.value += to.height - from.height;
      turn.value += (to.angle ?? 0) - (from.angle ?? 0);
      const [now, before] = [skewOf(to), skewOf(from)];
      skew.forEach((corner, i) => (corner.value += now[i] - before[i]));
    }
    return Math.hypot(to.x - from.x, to.y - from.y);
  };
  /** Goes where the thing it is on has gone since it was measured, and says how far that was. */
  const ride = () => {
    if (!shaped || !part || !box) return 0;
    if (box.corners) return rideSheet(part, { ...box, corners: box.corners });
    const { left, top } = part.getBoundingClientRect();
    const lean = leans.get(shaped);
    const now = { x: left - (lean?.x ?? 0), y: top - (lean?.y ?? 0) };
    const [dx, dy] = [now.x - corner.x, now.y - corner.y];
    if (!dx && !dy) return 0;
    corner = now;
    box = { ...box, x: box.x + dx, y: box.y + dy };
    if (holding) {
      at.x.value += dx;
      at.y.value += dy;
    }
    return Math.hypot(dx, dy);
  };
  /** Which button leans; its middle is measured without the lean it has. */
  const aimLean = (link: HTMLElement | null) => {
    if (link !== leaning) {
      const box = link?.getBoundingClientRect();
      const small = !!box && box.width <= LEAN_SIZE[0] && box.height <= LEAN_SIZE[1];
      leaning = link && box && small && !link.matches(NONE) && filled(getComputedStyle(link)) ? link : null;
      const lean = leaning && leans.get(leaning);
      if (box) {
        middle.x = box.left + box.width / 2 - (lean?.x ?? 0);
        middle.y = box.top + box.height / 2 - (lean?.y ?? 0);
      }
    }
    for (const [element, lean] of leans) if (element !== leaning) lean.toX = lean.toY = 0;
    if (!leaning) return;
    let lean = leans.get(leaning);
    if (!lean) leans.set(leaning, (lean = { x: 0, y: 0, toX: 0, toY: 0, written: '' }));
    lean.toX = clamp((pointer.x - middle.x) * LEAN_SHARE[0], -LEAN_MOST[0], LEAN_MOST[0]);
    lean.toY = clamp((pointer.y - middle.y) * LEAN_SHARE[1], -LEAN_MOST[1], LEAN_MOST[1]);
  };
  const aim = (element: Element | null, rescan = false) => {
    scene.pointAt?.(element, pointer.x, pointer.y);
    const under = element?.closest<HTMLElement>(LINKS) ?? null;
    const marked = element?.closest<HTMLElement>('[data-cursor]') ?? null;
    // A link inside a labelled element is still a link.
    labelled = marked && !(under && under !== marked && marked.contains(under)) ? marked : null;
    const reply = labelled || under ? false : scene.answers(pointer.x, pointer.y, element);
    setWord(labelled?.dataset.cursor ?? (typeof reply === 'string' ? reply : ''));
    const bare = !!element?.closest(BARE);
    quiet = !!element?.closest(NONE);
    const given = under || labelled ? false : (scene.gives?.(pointer.x, pointer.y, element) ?? false);
    const over = bare || quiet || given ? null : (element?.closest<HTMLElement>(SHAPED) ?? null);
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
      box = over && measure(over);
    }
    const large = !!over || !!reply || !!element?.closest(BLOCKS);
    free = quiet || given === 'glass' ? 0 : bare || given ? DROP_READING : large ? DROP_BIG : DROP;
    answered = free !== DROP;
    if (rescan) leaning = null;
    aimLean(under);
    // What a click does is said beside a word, not over it.
    const small = word && labelled ? labelled.getBoundingClientRect() : null;
    beside =
      word && box?.kind === 'word'
        ? { x: box.x + box.width / 2 + BESIDE_GAP, y: box.y }
        : small && small.width <= BESIDE_SIZE[0] && small.height <= BESIDE_SIZE[1]
          ? { x: small.right + BESIDE_GAP, y: small.top + small.height / 2 }
          : null;
    label.classList.toggle('is-beside', !!beside);
    // A link says only what is its own.
    const hinted = word ? null : (element?.closest<HTMLElement>('[data-hint]') ?? null);
    aimHint(
      hinted && (!under || under.contains(hinted))
        ? { key: hinted.dataset.hintKey ?? hinted.dataset.hint ?? '', words: hinted.dataset.hint ?? '' }
        : word || under
          ? null
          : (scene.hintAt?.(pointer.x, pointer.y, element) ?? null)
    );
  };
  const leave = () => {
    dropHint();
    scene.pointAt?.(null, pointer.x, pointer.y);
    labelled = shaped = part = box = null;
    settling = carried = false;
    free = DROP;
    quiet = answered = false;
    setWord('');
    dot?.classList.remove('is-pressed', 'is-quiet');
    aimLean(null);
  };

  const stepLeans = (dt: number, reducedMotion: boolean) => {
    let moving = false;
    const follow = reducedMotion ? 1 : dampingFactor(dt, LEAN_FOLLOW);
    for (const [element, lean] of leans) {
      if (reducedMotion) lean.toX = lean.toY = 0;
      lean.x += (lean.toX - lean.x) * follow;
      lean.y += (lean.toY - lean.y) * follow;
      const settled = Math.abs(lean.toX - lean.x) + Math.abs(lean.toY - lean.y) < 0.05;
      if (settled) Object.assign(lean, { x: lean.toX, y: lean.toY });
      else moving = true;
      const written = lean.x || lean.y ? `${lean.x.toFixed(2)}px ${lean.y.toFixed(2)}px` : '';
      if (written !== lean.written) element.style.translate = lean.written = written;
      if (settled && !written) leans.delete(element);
    }
    return moving;
  };
  const stepGlass = (dt: number, reducedMotion: boolean) => {
    const outline = box ?? (pointer.in ? (scene.outline?.() ?? null) : null);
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
    let moving = quick.loose;
    const held = quick.loose ? null : outline;
    holding = !!held;
    const drop = quick.loose ? LOOSE_DROP : free;
    const lean = leaning && leaning === shaped ? leans.get(leaning) : null;
    const angleTo = held?.angle ?? 0;
    const skewTo = held ? skewOf(held) : null;
    const speed = Math.hypot(at.x.speed, at.y.speed);
    const [along, across] =
      held || speed < 1
        ? [0, 0]
        : strainOf(
            at.x.speed / speed,
            at.y.speed / speed,
            MOST_DRAWN * Math.min(1, speed / (Math.max(DROP, drop) * FULL_SPEED))
          );
    for (const [value, target, [rate, damping], slack] of [
      [at.x, held ? held.x + (lean?.x ?? 0) : pointer.x, held ? SETTLE : FOLLOW, 0.1],
      [at.y, held ? held.y + (lean?.y ?? 0) : pointer.y, held ? SETTLE : FOLLOW, 0.1],
      [size.width, held?.width ?? drop, MOULD, 0.1],
      [size.height, held?.height ?? drop, MOULD, 0.1],
      [size.radius, held?.radius ?? drop / 2, MOULD, 0.1],
      [turn, angleTo, MOULD, 0.002],
      [surface.along, along, SURFACE, 0.002],
      [surface.across, across, SURFACE, 0.002]
    ] as const) {
      if (reducedMotion) Object.assign(value, { value: target, speed: 0 });
      else pull(value, target, rate, damping, dt);
      if (!rested(value, target, slack)) moving = true;
    }
    skewed = !!held?.corners;
    skew.forEach((corner, i) => {
      const target = skewTo?.[i] ?? 0;
      if (reducedMotion) Object.assign(corner, { value: target, speed: 0 });
      else if (corner.value || corner.speed || target) pull(corner, target, ...MOULD, dt);
      if (!rested(corner, target, 0.1)) moving = true;
      if (Math.abs(corner.value) > 0.4) skewed = true;
    });
    const line = held?.outline ?? null;
    if (held && line && line !== wrapped) {
      const away = haste.map((_, i) =>
        Math.hypot(held.x + line.points[2 * i] - pointer.x, held.y + line.points[2 * i + 1] - pointer.y)
      );
      const far = Math.max(...away);
      away.forEach((distance, i) => (haste[i] = CLOSES[0] + ((CLOSES[1] - CLOSES[0]) * distance) / far));
    }
    wrapped = line;
    bulged = !!line;
    const bulgeTo = held?.outline ? bulgeOf(held.outline, held.radius) : null;
    bulge.forEach((point, i) => {
      const target = bulgeTo?.[i] ?? 0;
      if (reducedMotion) Object.assign(point, { value: target, speed: 0 });
      else if (point.value || point.speed || target) pull(point, target, MOULD[0] * haste[i >> 1], MOULD[1], dt);
      if (!rested(point, target, 0.1)) moving = true;
      if (Math.abs(point.value) > 0.4) bulged = true;
    });
    const most = Math.max(size.width.value, size.height.value);
    const least = Math.min(size.width.value, size.height.value);
    // Only a drop is drawn out; on its way from a picture's shape it turns as it gets round.
    const round = held ? 0 : clamp(1 - (most - least) / (0.5 * Math.max(DROP, drop)));
    if (!held) {
      // However quick the pointer is, its dot stays in the glass.
      const [behindX, behindY] = [at.x.value - pointer.x, at.y.value - pointer.y];
      const behind = Math.hypot(behindX, behindY);
      const lets = Math.max(0, least) * 0.5 * DOT_STAYS;
      if (round === 1 && behind > lets) {
        at.x.value = pointer.x + (behindX / behind) * lets;
        at.y.value = pointer.y + (behindY / behind) * lets;
      }
    }
    const there = pointer.in && least > DROP_LEAST;
    if (ring) ring.style.visibility = there ? 'visible' : 'hidden';
    if (!there) shape = null;
    if (!there || !ring) return moving;

    const pulled = strainShape(surface);
    const width = Math.round(size.width.value * (1 + (pulled.long - 1) * round));
    const height = Math.round(size.height.value * (1 + (pulled.thin - 1) * round));
    // Drawn out it is an ellipse, which corners of half its width and half its height make.
    const oval = !held && round > 0;
    const radius = clamp(size.radius.value, 0, Math.min(width, height) / 2);
    // As it gets round again it swings upright.
    const angle = turn.value + pulled.angle * round * smoothstep(clamp((pulled.long - 1) / 0.12));
    const flat = { x: at.x.value, y: at.y.value, width, height, angle };
    const corners = skewed
      ? (cornersAt(flat).map(({ x, y }, i) => ({
          x: x + skew[2 * i].value,
          y: y + skew[2 * i + 1].value
        })) as unknown as Quad)
      : undefined;
    shape = { ...flat, radius: oval ? -1 : radius, corners, points: bulged ? pointsOn(flat, radius) : undefined };
    // The map is drawn for the shape it is going to, and stretches on the way there.
    if (held) {
      const [w, h, own] = [held.width, held.height, held.radius].map(Math.round);
      const look = held.kind === 'picture' ? slab(Math.min(w, h)) : clear(held.room ?? CLEAR_DEPTH);
      if (held.outline) glass?.outline(held.outline, look);
      else if (held.corners) glass?.sheet(held.corners, own, look);
      else glass?.shape(w, h, own, look, Math.round(angleTo / ANGLE_STEP) * ANGLE_STEP);
    } else if (!corners && !bulged) {
      const wide = drop || DROP;
      glass?.shape(wide, wide, wide / 2, quick.loose ? LOOSE_LENS : lens(wide));
    }
    drawGlass();
    return moving;
  };
  /** The points of the outline now, in the window. */
  const pointsOn = (
    { x, y, width, height }: { x: number; y: number; width: number; height: number },
    radius: number
  ) => {
    roundPoints(width, height, radius, points);
    for (let i = 0; i < points.length; i += 2) {
      const [u, v] = [points[i] / width + 0.5, points[i + 1] / height + 0.5];
      const pulled = (axis: 0 | 1) =>
        (1 - v) * ((1 - u) * skew[axis].value + u * skew[2 + axis].value) +
        v * (u * skew[4 + axis].value + (1 - u) * skew[6 + axis].value);
      points[i] += x + bulge[i].value + pulled(0);
      points[i + 1] += y + bulge[i + 1].value + pulled(1);
    }
    return points;
  };
  /** Round something of any shape the glass is cut along its line. */
  const drawLine = (line: Float32Array) => {
    if (!ring) return;
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < line.length; i += 2) {
      left = Math.min(left, line[i]);
      right = Math.max(right, line[i]);
      top = Math.min(top, line[i + 1]);
      bottom = Math.max(bottom, line[i + 1]);
    }
    const [cutX, cutY] = [left, top].map((edge) => Math.max(0, Math.ceil(-edge)));
    const [fromX, fromY] = [left + cutX, top + cutY];
    glass?.fit(Math.ceil(right - left), Math.ceil(bottom - top), cutX, cutY);
    const path = smoothLine(line, -fromX, -fromY);
    Object.assign(ring.style, {
      translate: `${fromX.toFixed(1)}px ${fromY.toFixed(1)}px`,
      width: `${(right - fromX).toFixed(1)}px`,
      height: `${(bottom - fromY).toFixed(1)}px`,
      borderRadius: '0',
      clipPath: `path("${path}")`
    });
    lineRim?.draw(path, bottom - top > LARGE);
    drawn = '';
  };
  /** Puts the glass where its shape is. What would be over the left or the top edge of the window is cut off: on a dense
   * screen Chrome shows the page mirrored there. */
  const drawGlass = () => {
    if (!ring || !shape) return;
    const { x, y, width, height, radius, angle, corners } = shape;
    rim.hidden = !!shape.points;
    lineRim?.show(!!shape.points);
    if (shape.points) {
      drawLine(shape.points);
      return;
    }
    const [wide, high] = boxRound(width, height, angle).map(Math.round);
    const box = corners ? boxOf(corners) : { left: x - wide / 2, top: y - high / 2, width: wide, height: high };
    const [cutX, cutY] = [box.left, box.top].map((edge) => Math.max(0, Math.ceil(-edge)));
    ring.style.translate = `${(box.left + cutX).toFixed(1)}px ${(box.top + cutY).toFixed(1)}px`;
    glass?.fit(Math.ceil(box.width), Math.ceil(box.height), cutX, cutY);
    const rounded = radius < 0 ? '50%' : `${radius.toFixed(1)}px`;
    const next = corners ? '' : [width, height, rounded, angle.toFixed(3), cutX, cutY].join(' ');
    if (next && next === drawn) return;
    drawn = next;
    const turned = Math.abs(angle) > 0.002;
    const own = corners && shiftBy(corners, -box.left - cutX, -box.top - cutY);
    const middle = [box.width / 2 - cutX, box.height / 2 - cutY] as const;
    const path = own
      ? quadPath(own, width, height, radius)
      : turned || cutX || cutY
        ? glassPath(...middle, width / 2, height / 2, radius, angle)
        : '';
    Object.assign(ring.style, {
      width: `${(box.width - cutX).toFixed(1)}px`,
      height: `${(box.height - cutY).toFixed(1)}px`,
      borderRadius: path ? '0' : rounded,
      clipPath: path
    });
    Object.assign(rim.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: own ? '0' : `${middle[0] - width / 2}px`,
      top: own ? '0' : `${middle[1] - height / 2}px`,
      borderRadius: rounded,
      rotate: turned && !own ? `${angle.toFixed(3)}rad` : '',
      transformOrigin: own ? '0 0' : '',
      transform: own ? quadMatrix(own, width, height) : ''
    });
  };

  return {
    move(event) {
      // Read before this handler writes anything, so the read costs no style work.
      scanned = { y: window.scrollY, at: event.timeStamp };
      const entered = !pointer.in;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const element = event.target instanceof Element ? event.target : null;
      lastSeen = { x: pointer.x, y: pointer.y };
      pointer.in = scene.inScene(element);
      if (entered) {
        // It comes in with the pointer, not from where that left.
        Object.assign(at.x, { value: pointer.x, speed: 0 });
        Object.assign(at.y, { value: pointer.y, speed: 0 });
      }
      show(pointer.in);
      placeDot();
      if (hinting) placeHint();
      if (pointer.in) aim(element);
      else leave();
    },
    press(reducedMotion) {
      if (!pointer.in) return;
      hintNode.classList.remove('is-on');
      dot?.classList.add('is-pressed');
      // Pressed, the glass gives, and springs back past its shape.
      const give = holding ? 90 : size.width.value * 9;
      size.width.speed -= give;
      size.height.speed -= give;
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
          if (pointer.in && !settling && shaped) box = measure(shaped);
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
      show(pointer.in);
      if (pointer.in) aim(element, true);
      else leave();
    },
    step(dt, reducedMotion) {
      // The word can change while the pointer rests, as Copy does to Copied.
      if (labelled && (labelled.dataset.cursor ?? '') !== word) setWord(labelled.dataset.cursor ?? '');
      const moving = [stepLeans(dt, reducedMotion), stepGlass(dt, reducedMotion)].some(Boolean);
      // The word opens out of the dot, or stands beside a small thing.
      const { x, y } = beside ?? pointer;
      if (word) label.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      return moving || rescanOnRest || settling;
    },
    follow() {
      if (!ride()) return;
      if (shape) {
        const [dx, dy] = [at.x.value - shape.x, at.y.value - shape.y];
        for (let i = 0; i < points.length; i += 2) {
          points[i] += dx;
          points[i + 1] += dy;
        }
        shape = { ...shape, x: at.x.value, y: at.y.value, corners: shape.corners && shiftBy(shape.corners, dx, dy) };
      }
      drawGlass();
    },
    glass: () => (pointer.in ? shape : null),
    stand(host) {
      if (ring?.parentElement === host) return;
      for (const node of [ring, dot, ...bursts, label, hintNode]) if (node) host.append(node);
      lookAgain();
    },
    dispose() {
      dropHint();
      for (const node of [hintNode, label, rim, ...bursts]) node.remove();
      glass?.dispose();
      for (const element of leans.keys()) element.style.translate = '';
      leans.clear();
    }
  };
}
