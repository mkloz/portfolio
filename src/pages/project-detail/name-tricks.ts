/**
 * Pressed, a project's name does for a moment what the project does. The letters only move, so the heading is itself
 * again afterwards. All distances are in the heading's em.
 */

interface Letter {
  readonly node: HTMLElement;
  /** Its left edge and its width. */
  readonly left: number;
  readonly width: number;
}
interface Name {
  /** The whole name, for what moves it as one piece. */
  readonly word: HTMLElement;
  readonly letters: readonly Letter[];
  readonly width: number;
}
type Trick = (name: Name) => Animation[];

const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';
const LANDS = 'cubic-bezier(0.34, 1.5, 0.64, 1)';
const em = (value: number) => `${value.toFixed(4)}em`;
const move = (x: number, y = 0) => `translate(${em(x)}, ${em(y)})`;

/** Findafew puts people in small groups: its letters come apart as FIND A FEW. */
const GROUPS = [4, 5];
const GROUP_GAP = 0.24;
const findafew: Trick = ({ letters, width }) => {
  // They keep to the column: with the gaps the whole is drawn a little smaller.
  const scale = width / (width + GROUP_GAP * GROUPS.length);
  return letters.map(({ node, left, width: own }, i) => {
    const group = GROUPS.filter((from) => i >= from).length;
    const middle = left + own / 2;
    const apart = `${move((middle + group * GROUP_GAP) * scale - middle)} scale(${scale.toFixed(4)})`;
    return node.animate(
      [
        { transform: 'none', easing: EASE },
        { transform: `${move(0, -0.09)} scale(${scale.toFixed(4)})`, offset: 0.14, easing: LANDS },
        { transform: apart, offset: 0.36 },
        { transform: apart, offset: 0.78, easing: EASE },
        { transform: 'none' }
      ],
      { duration: 2300, delay: group * 110, fill: 'backwards' }
    );
  });
};

/** UEvent sells tickets: its stub tears off, and the next one comes out. */
const uevent: Trick = ({ letters }) =>
  letters.map(({ node }, i) =>
    i
      ? node.animate(
          [
            { transform: 'none', easing: EASE },
            { transform: move(0.05, 0), offset: 0.16 },
            { transform: move(0.05, 0), offset: 0.8, easing: EASE },
            { transform: 'none' }
          ],
          { duration: 1500 }
        )
      : node.animate(
          [
            { transform: 'none', easing: EASE },
            { transform: `${move(-0.05, 0.02)} rotate(-9deg)`, offset: 0.2 },
            { transform: `${move(-0.05, 0.02)} rotate(-9deg)`, offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
            { transform: `${move(-0.16, 1.1)} rotate(-38deg)`, opacity: 1, offset: 0.52 },
            { transform: `${move(-0.18, 1.3)} rotate(-44deg)`, opacity: 0, offset: 0.56, easing: 'step-end' },
            { transform: move(0, -1.05), opacity: 1, offset: 0.6, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
            { transform: 'none', opacity: 1 }
          ],
          { duration: 1500 }
        )
  );

/** Webster edits pictures: the name is turned, stretched and slanted, and then all of it is undone, step by step. */
const TURNED = 'rotate(-5deg)';
const STRETCHED = `${TURNED} scale(0.86, 1.18)`;
const SLANTED = `${STRETCHED} skewX(-16deg)`;
const webster: Trick = ({ word }) => [
  word.animate(
    [
      { transform: 'none', easing: EASE },
      { transform: TURNED, offset: 0.18 },
      { transform: TURNED, offset: 0.24, easing: EASE },
      { transform: STRETCHED, offset: 0.4 },
      { transform: STRETCHED, offset: 0.46, easing: EASE },
      { transform: SLANTED, offset: 0.62, easing: 'step-end' },
      { transform: STRETCHED, offset: 0.78, easing: 'step-end' },
      { transform: TURNED, offset: 0.87, easing: 'step-end' },
      { transform: 'none', offset: 0.96 },
      { transform: 'none' }
    ],
    { duration: 2100 }
  )
];

/** Chronos is a calendar: the letters turn over like the leaves of a station clock. */
const LEAVES = 3;
const chronos: Trick = ({ letters }) =>
  letters.map(({ node }, i) =>
    node.animate(
      [
        { transform: 'perspective(4em) rotateX(0deg)', easing: 'ease-in' },
        { transform: 'perspective(4em) rotateX(-90deg)', offset: 0.5, easing: 'step-end' },
        { transform: 'perspective(4em) rotateX(90deg)', offset: 0.501, easing: 'ease-out' },
        { transform: 'perspective(4em) rotateX(0deg)' }
      ],
      { duration: 250, delay: i * 95, iterations: LEAVES }
    )
  );

/** Usof is a forum with votes: its letters change places as the votes come in, until they stand as they did. */
const ORDERS = ['1023', '1032', '3102', '0123'];
const usof: Trick = ({ letters }) => {
  const lefts = ORDERS.map((order) => {
    let at = letters[0].left;
    const placed: number[] = [];
    for (const i of Array.from(order, Number)) {
      placed[i] = at;
      at += letters[i].width;
    }
    return placed;
  });
  return letters.map(({ node, left }, i) => {
    const frames: Keyframe[] = [{ transform: 'none', easing: EASE }];
    lefts.forEach((placed, step) => {
      const before = step ? lefts[step - 1][i] : left;
      const [from, to] = [before - left, placed[i] - left];
      const at = (share: number) => (step + share) / ORDERS.length;
      // One that goes up in the list passes over the others.
      const rises = to < from ? -0.16 : to > from ? 0.05 : 0;
      frames.push(
        { transform: move((from + to) / 2, rises), offset: at(0.36), easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        { transform: move(to), offset: at(0.72), easing: 'linear' },
        { transform: move(to), offset: at(1), easing: EASE }
      );
    });
    return node.animate(frames, { duration: 2300 });
  });
};

/** Citywheels sells cars: the name leaves, leaning back, and comes round again to brake at its place. */
const citywheels: Trick = ({ word, width }) => {
  const away = document.documentElement.clientWidth / (parseFloat(getComputedStyle(word).fontSize) || 1) + 0.4;
  const back = width + word.getBoundingClientRect().left / (parseFloat(getComputedStyle(word).fontSize) || 1) + 0.4;
  return [
    word.animate(
      [
        { transform: 'none', easing: 'ease-out' },
        { transform: `${move(-0.06)} skewX(6deg)`, offset: 0.1, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
        { transform: `${move(away)} skewX(14deg)`, offset: 0.46, easing: 'step-end' },
        { transform: `${move(-back)} skewX(14deg)`, offset: 0.52, easing: 'cubic-bezier(0.1, 0.6, 0.3, 1)' },
        { transform: `${move(0.02)} skewX(-9deg)`, offset: 0.88, easing: 'ease-out' },
        { transform: 'none' }
      ],
      { duration: 2000 }
    )
  ];
};

const TRICKS: Record<string, Trick> = { findafew, uevent, webster, chronos, usof, citywheels };

export const hasTrick = (slug: string) => slug in TRICKS;

/** Plays the project's trick on its name; resolves when the name is itself again. */
export async function playName(slug: string, word: HTMLElement): Promise<void> {
  const size = parseFloat(getComputedStyle(word).fontSize);
  const letters = Array.from(word.querySelectorAll<HTMLElement>('.roll-ch'), (node) => ({
    node,
    left: node.offsetLeft / size,
    width: node.offsetWidth / size
  }));
  const last = letters[letters.length - 1];
  const width = last.left + last.width;
  // Leaving the page cancels them, and there is nothing left to put right.
  await Promise.allSettled(TRICKS[slug]({ word, letters, width }).map(({ finished }) => finished));
}
