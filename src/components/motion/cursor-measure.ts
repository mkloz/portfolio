import { type GlassBox, outlineShape, sheetShape } from '@/components/glass/glass-box';
import { cornersOf, isLevel } from '@/components/glass/quad';
import type { Point } from '@/lib/cinematic/types';

import { outlineLetters } from './letter-outline';

// The shape that the pointer's glass takes of an element of the page (cursor.ts).

export const LINKS = 'a,button';
export const PANELS = '.tb,.sc';
/** What draws a pointer of its own, a cross or a mark that moves along: neither the glass nor the dot is wanted. */
export const NONE = '[data-glass="none"]';
/** What has glass of its own, drawn with it. */
export const DRAWN = '[data-glass="drawn"]';
/** The part of a thing that has its shape, flat on the page or turned in space. */
const PART = '[data-glass="shape"],[data-glass="turned"]';
/** What has no shape of its own though it answers all over: only the drop, a large one. */
const SHAPELESS = '[data-glass="drop"]';
/** A name: the glass goes round its letters, on a link that is more than its name too. */
const NAME = '[data-glass="word"],[data-glass="caps"]';
/** One in the display face, all capitals, has the glass close round its letters, with this much room (letter-outline.ts). */
const CAPS = '[data-glass="caps"]';
const CAPS_ROOM = 11;
/** The glass takes a shape up to this size; anything bigger only grows the drop. */
const SHAPE_MOST = [980, 640] as const;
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

/** Whether it has a fill or an edge of its own. */
export const filled = (look: CSSStyleDeclaration) =>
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

/** What the glass is on: its shape, the part of the thing that has it, and where the corner of that is. */
export interface Measured {
  readonly box: GlassBox;
  readonly part: HTMLElement;
  readonly corner: Point;
}

/** The box the glass takes, without the lean of a button: a thing with a shape of its own whole, any other link round
 * its text. Null where it has none to take. */
export function measure(target: HTMLElement, lean: Point): Measured | null {
  if (target.matches(SHAPELESS)) return null;
  const part = target.matches(PART) ? target : (target.querySelector<HTMLElement>(`${PART},${NAME}`) ?? target);
  const look = getComputedStyle(part);
  const whole = part.getBoundingClientRect();
  const corner = { x: whole.left - lean.x, y: whole.top - lean.y };
  const lies = part.dataset.glass === 'turned' || target.matches(PANELS) ? cornersOf(part) : null;
  if (lies && !isLevel(lies)) {
    const sheet = sheetShape(lies, parseFloat(look.borderTopLeftRadius) || 0);
    return sheet.width > SHAPE_MOST[0] || sheet.height > SHAPE_MOST[1] ? null : { box: sheet, part, corner };
  }
  const capitals = part.matches(CAPS) ? outlineLetters(part, look, CAPS_ROOM) : null;
  if (capitals) {
    const box = outlineShape(capitals.outline, capitals.x, capitals.y, 'panel', CAPS_ROOM);
    return { box, part, corner };
  }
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
  const box: GlassBox = {
    x: rect.left + rect.width / 2 - lean.x,
    y: rect.top + rect.height / 2 - lean.y,
    width,
    height,
    radius: Math.min(width / 2, height / 2, round),
    kind,
    room: solid ? down : Math.min(across, down + 3)
  };
  return { box, part, corner };
}
