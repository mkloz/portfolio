import { type Outline, traceOutline } from '@/components/glass/outline';

// The outline of words set in the display face, all capitals, for the glass that closes round them.

/** How high a capital is, of the size of the type. */
export const CAPITAL = 0.861;
/** Inner corners and the gaps between letters are filled this far, as a share of the size of the type. */
const FILL = 0.075;
const FILL_LEAST = 11;

interface Placed {
  readonly outline: Outline;
  /** The point of the window it was traced from. */
  readonly x: number;
  readonly y: number;
}
interface Piece {
  readonly words: string;
  readonly left: number;
  /** The middle of its line. */
  readonly middle: number;
}

let measuring: CanvasRenderingContext2D | null = null;
/** How far under the middle of its line a word stands. Systems read this from a font each in their own way. */
function standsUnder(font: string) {
  measuring ??= document.createElement('canvas').getContext('2d');
  if (!measuring) return 0;
  measuring.font = font;
  const { fontBoundingBoxAscent, fontBoundingBoxDescent } = measuring.measureText('H');
  return (fontBoundingBoxAscent - fontBoundingBoxDescent) / 2;
}

/** One capital that begins at (0, 0) and stands on a line `height` under it. */
export const outlineLetter = (letter: string, face: string, width: number, height: number, room: number) =>
  traceOutline(
    `${letter} ${width.toFixed(1)} ${height.toFixed(1)} ${room}`,
    [width, height],
    room,
    Math.max(FILL_LEAST, (height / CAPITAL) * FILL),
    (context) => {
      context.font = `400 ${height / CAPITAL}px ${face}`;
      context.fillText(letter, 0, height);
    }
  );

/** Some capitals of a word, each so far along, that stand on a line `height` under where they begin. */
export function outlineRun(
  letters: readonly (readonly [string, number])[],
  face: string,
  height: number,
  room: number
) {
  const size = height / CAPITAL;
  measuring ??= document.createElement('canvas').getContext('2d');
  if (!measuring) return null;
  measuring.font = `400 ${size}px ${face}`;
  let [end, apart] = [0, 0];
  for (const [letter, at] of letters) {
    apart = Math.max(apart, at - end);
    end = at + measuring.measureText(letter).width;
  }
  return traceOutline(
    `run ${letters.map(([letter, at]) => letter + at.toFixed(0)).join('')} ${height.toFixed(1)} ${room}`,
    [end, height],
    room,
    // Two words are one drop too.
    Math.max(size * FILL, apart * 0.65 - room),
    (context) => {
      context.font = `400 ${size}px ${face}`;
      for (const [letter, at] of letters) context.fillText(letter, at, height);
    },
    { cells: 90_000 }
  );
}

/** Everything that is written in an element, and round marks beside it. The letters of a roll are drawn from an
 * attribute (roll-text.tsx), and may be on the move, so their places in their line count. */
function readPieces(element: HTMLElement, middle: number | null, scale: number, type: number, upper: boolean) {
  const pieces: Piece[] = [];
  const rounds: DOMRect[] = [];
  for (const letter of element.querySelectorAll<HTMLElement>('[data-piece]')) {
    const line = letter.offsetParent?.getBoundingClientRect();
    if (!line) continue;
    const left = line.left + letter.offsetLeft * scale;
    pieces.push({ words: letter.dataset.piece ?? '', left, middle: line.top + line.height / 2 });
  }
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest('.selection-copy,i,small') || !node.textContent?.trim()) continue;
    if (Math.abs(parseFloat(getComputedStyle(parent).fontSize) * scale - type) > 1) continue;
    range.selectNodeContents(node);
    const { left, top, height } = range.getBoundingClientRect();
    pieces.push({ words: node.textContent, left, middle: middle ?? top + height / 2 });
  }
  for (const mark of element.querySelectorAll('svg')) rounds.push(mark.getBoundingClientRect());
  return { pieces: upper ? pieces.map((piece) => ({ ...piece, words: piece.words.toUpperCase() })) : pieces, rounds };
}

export function outlineLetters(element: HTMLElement, look: CSSStyleDeclaration, room: number): Placed | null {
  const whole = element.getBoundingClientRect();
  const scale = element.offsetWidth ? whole.width / element.offsetWidth : 1;
  const type = parseFloat(look.fontSize) * scale;
  // Letters that rise out of their line are taken to be in it.
  const middle = look.overflow === 'visible' ? null : whole.top + whole.height / 2;
  const { pieces, rounds } = readPieces(element, middle, scale, type, look.textTransform === 'uppercase');
  if (!pieces.length) return null;
  const font = `400 ${type}px ${look.fontFamily}`;
  const foot = pieces[0].middle + standsUnder(font);
  const head = foot - CAPITAL * type;
  const [x, y] = [Math.min(...pieces.map(({ left }) => left)), Math.min(head, ...rounds.map(({ top }) => top))];
  const size = [
    Math.max(whole.right, ...rounds.map(({ right }) => right)) - x,
    Math.max(foot, ...rounds.map(({ bottom }) => bottom)) - y
  ] as const;
  // A mark may move beside its word, so where it is counts too.
  const places = [
    ...pieces.map(({ words, left }) => `${words}${(left - x).toFixed(0)}`),
    ...rounds.map(({ left, top, width }) => `o${[left - x, top - foot, width].map((side) => side.toFixed(0)).join()}`)
  ];
  const outline = traceOutline(
    [places.join(''), type.toFixed(1), size[0].toFixed(0), room].join(' '),
    size,
    room,
    Math.max(FILL_LEAST, type * FILL),
    (context) => {
      context.font = font;
      context.letterSpacing = look.letterSpacing === 'normal' ? '0px' : `${parseFloat(look.letterSpacing) * scale}px`;
      for (const { words, left } of pieces) context.fillText(words, left - x, foot - y);
      for (const { left, top, width, height } of rounds) {
        context.beginPath();
        context.ellipse(left + width / 2 - x, top + height / 2 - y, width / 2, height / 2, 0, 0, 2 * Math.PI);
        context.fill();
      }
    }
  );
  return outline && { outline, x, y };
}
