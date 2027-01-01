import { skillGroups } from '@/data/cinematic/home-skills';
import { clamp, easeOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { STAGE_HEIGHT } from '@/lib/cinematic/stage';
import type { Point } from '@/lib/cinematic/types';

import { ATLAS_FONT_SIZE, type GlyphAtlas } from './glyph-atlas';
import type { Ink } from './ink-gl';
import { type PortraitLetters, portraitPhoto } from './portrait-letters';

// The portrait at the end, pressed: he draws in and goes off like a firework. The photo is gone from the pointer
// outwards, and the words he is set in shoot away from there: some are its rays, most burn out at once, and a few skills
// open large. Those hang for a moment, drop one after another, and come to lie on each other at the bottom. Then each is
// pulled up again and breaks into the words of a few of his lines, from the shoulders to the hair, and the photo comes
// back from the face outwards. Lengths are in stage units, times in ms.

/** He draws in for so long before he goes off. */
const WINDS = 120;
const DRAWN_IN = 0.06;
/** How far the burst goes through him in a ms. */
const BURSTS = 2.9;

/** Where the skills open, as a turn round the middle and how far out: clear of the columns at the sides and of the line at
 * the top, and of each other. */
const SKY = { x: 752, y: 400, across: 350, down: 232 } as const;
const PLACES = [
  ...Array.from({ length: 8 }, (_, i) => [(i + 0.5) / 8, 1] as const),
  ...Array.from({ length: 4 }, (_, i) => [i / 4, 0.44] as const)
].sort(([a], [b]) => a - b);
const MANY = PLACES.length;
/** The share of the way out that is still to go falls to a third in so many ms. */
const OPENS = 130;
/** They let go one after another, the low ones first. */
const LEAVES = 600;
const LEAVES_EACH = 30;
/** A ms of falling makes them so much faster, and off the ground they keep so much of it. */
const WEIGHT = 0.0054;
const BOUNCES = 0.34;
/** They come to lie here, between the columns, and over the line that says what was found; a line of their type is so high. */
const GROUND = { from: 292, to: 1212, y: 820 } as const;
const HIGH = 12.4;
/** How far they tip over on the way down, and how crooked they lie. */
const TIPS = 0.42;
const LIES = 0.05;
/** Their dark edge. */
const EDGE = 1.1;
const AROUND = [-EDGE, EDGE].flatMap((x) => [-EDGE, EDGE].map((y) => [x, y]));

/** The rays: every other one goes only so far. */
const RAYS = 60;
const FAR = [350, 610] as const;
const RAY_SIZE = [1.7, 2.3] as const;
const BURNS = [560, 1000] as const;
const SHAKES = 0.45;
/** All the other words only go so far, and are out as soon. */
const SPARKS = [50, 170] as const;
const SPARKS_BURN = [150, 300] as const;
/** What is written in the footer stays readable: nothing that flies is seen there. Left, top, right and
 * bottom; on a wide window it stands farther out than the stage. */
const WRITTEN = [
  [-400, 0, 606, 172],
  [-400, 326, 276, 690],
  [1222, 326, 1840, 520],
  [-400, 866, 310, 900],
  [1090, 866, 1840, 900]
] as const;
const CLEARS = 46;

/** The skills are pulled up again: when the first is, how long after it the next, how long each is on its way, and how
 * long its words then take along their lines. */
const RETURNS = 1740;
const RETURNS_EACH = 62;
const PULLED = 240;
const SPREADS = 380;
/** Then the photo comes, for so long. */
export const FORMS = RETURNS + (MANY - 1) * RETURNS_EACH + PULLED + SPREADS - 210;
const FORMS_FOR = 440;
export const BLAST_MS = FORMS + FORMS_FOR;
/** By then the photo covers the letters behind him, and they light up again. */
export const DAWNS = FORMS + 0.6 * FORMS_FOR;
/** The way the photo comes back from. */
const FACE = { x: portraitPhoto.x + portraitPhoto.width / 2, y: 470 } as const;
const SOFT = 90;

/** A word of the portrait: its letters, in order, its middle, and how far it goes to either side of that. */
export interface Word extends Point {
  readonly from: number;
  readonly to: number;
  readonly half: number;
  readonly name: string;
  /** The edge of him did not cut it short. */
  readonly whole: boolean;
}

/** The words as they stand in the lines of the portrait. */
export function wordsOf({ count, x, y, width, chars }: PortraitLetters): readonly Word[] {
  const joined = (i: number) =>
    i > 0 && i < count && y[i] === y[i - 1] && x[i] - x[i - 1] < (width[i] + width[i - 1]) / 2 + 1;
  const words: Word[] = [];
  for (let from = 0; from < count;) {
    let to = from + 1;
    if (chars[from] !== '·') {
      while (joined(to) && chars[to] !== '·') to++;
      words.push({
        from,
        to,
        x: (x[from] + x[to - 1]) / 2,
        y: y[from],
        half: (x[to - 1] - x[from] + width[from]) / 2,
        name: chars.slice(from, to).join(''),
        whole: joined(from) && joined(to) && chars[from - 1] === '·'
      });
    }
    from = to;
  }
  return words;
}

/** The first skill of each group, then the second. A name of two words has no space in the portrait and would be hard to
 * read. */
const FIRST = Array.from({ length: 9 }, (_, i) => skillGroups.flatMap(([, skills]) => skills.slice(i, i + 1)))
  .flat()
  .filter((skill) => !skill.includes(' '))
  .map((skill) => skill.toUpperCase());

/** A number of a word's own, 0 to 1, the same each time. */
const own = (i: number, salt: number) => {
  const n = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

/** A skill that opens: where and how large, when it lets go and is down, how it lies, and what it is pulled up to. */
export interface Skill {
  readonly word: Word;
  readonly opens: Point;
  readonly size: number;
  readonly leaves: number;
  readonly lands: number;
  readonly lies: Point;
  readonly angle: number;
  readonly back: number;
  readonly line: Point;
}
interface Ray {
  readonly way: number;
  readonly far: number;
  readonly size: number;
  readonly burns: number;
}
export interface Blast extends Point {
  readonly at: number;
  /** From the pointer to the farthest corner of him. */
  readonly reach: number;
  readonly skills: readonly Skill[];
  /** For each of the words its flight, or the skill it is, and then the skill that brings it back. */
  readonly flights: readonly { readonly out: Ray | Skill; readonly by: Skill }[];
}

const farthest = ({ x, y }: Point) => {
  const { x: left, y: top, width } = portraitPhoto;
  return Math.hypot(Math.max(x - left, left + width - x), Math.max(y - top, STAGE_HEIGHT - y));
};
const turnOf = (at: Point, round: Point) => Math.atan2(at.y - round.y, at.x - round.x);

/** Where each comes to lie, one after another: as low as it can near the place it falls to, on those that lie there. */
function pile(falling: readonly { readonly x: number; readonly half: number; readonly high: number }[]) {
  const lying: { left: number; right: number; top: number }[] = [];
  return falling.map(({ x, half, high }) => {
    let best = { x, y: -Infinity };
    for (let aside = 0; aside <= 200; aside += 20)
      for (const side of aside ? [-1, 1] : [1]) {
        const to = clamp(x + side * aside, GROUND.from + half, GROUND.to - half);
        const under = lying.filter(({ left, right }) => to + half > left && to - half < right);
        const y = Math.min(GROUND.y, ...under.map(({ top }) => top));
        // To fall a little aside is worth it only for a place that is truly lower.
        if (y > best.y + 8) best = { x: to, y };
      }
    lying.push({ left: best.x - half, right: best.x + half, top: best.y - high });
    return { x: best.x, y: best.y - high / 2 };
  });
}

/** All that will happen, as of the press at a point: each time other skills open. */
export function blastFrom(point: Point, at: number, words: readonly Word[], presses = 0): Blast {
  const away = (word: Point) => Math.hypot(word.x - FACE.x, word.y - FACE.y);
  const nearest = new Map<string, Word>();
  for (const word of words) {
    const before = nearest.get(word.name);
    if (word.whole && (!before || away(word) < away(before))) nearest.set(word.name, word);
  }
  const names = FIRST.flatMap((name) => nearest.get(name) ?? []);
  const from = (presses * MANY) % names.length;
  const open = [...names.slice(from), ...names.slice(0, from)].slice(0, MANY);

  // Each goes out on its own side of him, where it can.
  const turn = (word: Word) => (turnOf(word, FACE) / (2 * Math.PI) + 1) % 1;
  const hung = open
    .sort((a, b) => turn(a) - turn(b))
    .map((word, i) => {
      const [round, out] = PLACES[i];
      const [cos, sin] = [Math.cos(round * 2 * Math.PI), Math.sin(round * 2 * Math.PI)];
      const size = Math.min(out < 1 ? 3.3 : lerp(3.7, 4.5, own(i, presses + 5)), 104 / word.half);
      return { word, size, opens: { x: SKY.x + SKY.across * out * cos, y: SKY.y + SKY.down * out * sin } };
    })
    .sort((a, b) => b.opens.y - a.opens.y);
  const lies = pile(
    hung.map(({ word, size, opens }) => ({ x: opens.x, half: word.half * size + 7, high: HIGH * size }))
  );

  // His lines from below, and as many words of them for each skill. The one that fell last lies on top and goes first.
  const standing = words.map((word, i) => ({ word, i })).sort((a, b) => b.word.y - a.word.y);
  const share = standing.length / MANY;
  const shares = hung.map((_, i) => standing.slice(Math.round(i * share), Math.round((i + 1) * share)));
  const skills = hung.map((skill, i): Skill => {
    const order = MANY - 1 - i;
    const lines = shares[order];
    const middle = (of: 'x' | 'y') => lines.reduce((sum, { word }) => sum + word[of], 0) / lines.length;
    const leaves = LEAVES + i * LEAVES_EACH;
    return {
      ...skill,
      leaves,
      lands: leaves + Math.sqrt((2 * (lies[i].y - skill.opens.y)) / WEIGHT),
      lies: lies[i],
      angle: (own(i, presses + 2) - 0.5) * 2 * LIES,
      back: RETURNS + order * RETURNS_EACH,
      line: { x: middle('x'), y: middle('y') }
    };
  });

  const by = new Map(shares.flatMap((lines, order) => lines.map(({ i }) => [i, skills[MANY - 1 - order]] as const)));
  const opened = new Map(skills.map((skill) => [skill.word, skill]));
  // The rays are spread evenly round the pointer, each on the side it stands on.
  const whole = words.filter((word) => word.whole && !opened.has(word) && word.name.length > 2);
  whole.sort((a, b) => turnOf(a, point) - turnOf(b, point));
  const rays = new Map<Word, Ray>();
  for (let i = 0; i < RAYS; i++)
    rays.set(whole[Math.floor(((i + 0.5) * whole.length) / RAYS)], {
      way: -Math.PI + ((i + 0.5) / RAYS) * 2 * Math.PI,
      far: FAR[i % 2] + 50 * own(i, 4),
      size: lerp(...RAY_SIZE, own(i, 9)),
      burns: lerp(...BURNS, own(i, 3))
    });
  const flights = words.map((word, i) => ({
    out: opened.get(word) ??
      rays.get(word) ?? {
        way: turnOf(word, point) + own(i, 2) - 0.5,
        far: Math.hypot(word.x - point.x, word.y - point.y) + lerp(...SPARKS, own(i, 4)),
        size: 1,
        burns: lerp(...SPARKS_BURN, own(i, 3))
      },
    by: by.get(i) ?? skills[0]
  }));
  return { ...point, at, reach: farthest(point) + SOFT, skills, flights };
}

/** How large he is, drawn in towards the pointer and then blown out. */
export const swellAt = (since: number) =>
  since < WINDS
    ? 1 - DRAWN_IN * easeOutCubic(since / WINDS)
    : lerp(1 - DRAWN_IN, 1.05, easeOutCubic(segmentProgress(since, WINDS, WINDS + 160)));

/** The part of the picture there is so long after the press: a hole in it, or only what is in a circle; `soft` is how wide
 * their edge is. */
export interface Hole extends Point {
  readonly radius: number;
  readonly soft: number;
  readonly only: boolean;
}
export function holeAt({ x, y, reach }: Blast, since: number): Hole | null {
  if (since < WINDS) return null;
  if (since < FORMS) return { x, y, radius: Math.min((since - WINDS) * BURSTS, reach), soft: SOFT, only: false };
  const formed = segmentProgress(since, FORMS, BLAST_MS);
  return { ...FACE, radius: formed ** 1.5 * (farthest(FACE) + SOFT), soft: SOFT, only: true };
}
/** There is nothing of it. */
export const isGone = ({ reach }: Blast, since: number) => (since - WINDS) * BURSTS >= reach && since < FORMS;

export interface Flung extends Point {
  readonly angle: number;
  readonly size: number;
  readonly shown: number;
  /** It is in the picture, as light as it is there. */
  readonly home: number;
}

/** An angle as text is read: never upside down. */
const readable = (angle: number) => angle - Math.PI * Math.round(angle / Math.PI);

/** How much of something so long is seen there, beside what is written. */
function clearOf(x: number, y: number, angle: number, half: number) {
  let seen = 1;
  for (const [left, top, right, bottom] of WRITTEN)
    for (const end of [-0.8, 0, 0.8]) {
      const [atX, atY] = [x + end * half * Math.cos(angle), y + end * half * Math.sin(angle)];
      seen = Math.min(seen, clamp(Math.max(left - atX, atX - right, top - atY, atY - bottom) / CLEARS));
    }
  return seen;
}

/** Where a skill is from the burst until it breaks; null while it is not off him, and after that. */
export function skillAt(blast: Blast, skill: Skill, since: number): Flung | null {
  const { word, opens, size, leaves, lands, lies, angle, back, line } = skill;
  const flown = since - WINDS - Math.hypot(word.x - blast.x, word.y - blast.y) / BURSTS;
  if (flown <= 0 || since >= back + PULLED) return null;
  const out = 1 - Math.exp(-flown / OPENS);
  const tips = (angle / LIES) * TIPS;
  if (since < lands) {
    const falls = Math.max(0, since - leaves);
    const fallen = falls / (lands - leaves);
    return {
      x: lerp(lerp(word.x, opens.x, out), lies.x, fallen),
      y: lerp(word.y, opens.y, out) + (WEIGHT * falls * falls) / 2,
      angle: tips * fallen ** 2,
      size: lerp(1, size, out),
      shown: 1,
      home: 0
    };
  }
  if (since < back) {
    // It comes off the ground twice, each time slower.
    let after = since - lands;
    let speed = WEIGHT * (lands - leaves) * BOUNCES;
    for (let i = 0; i < 2 && after > (2 * speed) / WEIGHT; i++) {
      after -= (2 * speed) / WEIGHT;
      speed *= i ? 0 : BOUNCES;
    }
    const up = Math.max(0, speed * after - (WEIGHT * after * after) / 2);
    const settles = Math.exp(-(since - lands) / 110);
    return { ...lies, y: lies.y - up, angle: lerp(angle, tips, settles), size, shown: 1, home: 0 };
  }
  const pulled = (since - back) / PULLED;
  const way = pulled ** 2.4;
  return {
    x: lerp(lies.x, line.x, way),
    y: lerp(lies.y, line.y, way) - 46 * Math.sin(Math.PI * pulled),
    angle: angle * (1 - way),
    size: size * lerp(1, 0.72, way),
    shown: 1 - segmentProgress(pulled, 0.72, 1),
    home: 0
  };
}

/** Where any other word is, or a skill once it is one of them again. */
export function flungAt(blast: Blast, word: Word, i: number, since: number): Flung | null {
  const { out, by } = blast.flights[i];
  const { x, y, half } = word;
  const spread = (since - by.back - 0.8 * PULLED) / SPREADS;
  if (spread >= 0) {
    // Out of the middle of its lines, along them.
    const way = 1 - (1 - clamp(spread)) ** 4;
    const from = holeAt(blast, since);
    const covered = from?.only ? clamp((from.radius - Math.hypot(x - from.x, y - from.y)) / SOFT) : 0;
    return {
      x: lerp(lerp(by.line.x, x, 0.5), x, way),
      y: lerp(lerp(by.line.y, y, 0.5), y, way),
      angle: 0,
      size: lerp(1.35, 1, way),
      shown: clamp(spread * 2.4) * (1 - covered),
      home: 1
    };
  }
  if ('opens' in out) return null;
  const flown = since - WINDS - Math.hypot(x - blast.x, y - blast.y) / BURSTS;
  const burnt = flown / out.burns;
  if (flown <= 0 || burnt >= 1) return null;
  const gone = 1 - Math.exp(-flown / OPENS);
  const angle = readable(out.way) * clamp(flown / 70);
  const at = {
    x: lerp(x, blast.x + Math.cos(out.way) * out.far, gone),
    y: lerp(y, blast.y + Math.sin(out.way) * out.far, gone) + 150 * (flown / 1000) ** 2
  };
  const size = lerp(1, out.size, gone);
  const light = (1 - burnt) ** 0.8 * (1 - SHAKES * burnt * (0.5 + 0.5 * Math.sin(since * 0.045 + i)));
  return {
    ...at,
    angle,
    size,
    shown: light * clearOf(at.x, at.y, angle, half * size),
    home: 1 - clamp(flown / 120)
  };
}

/** Prints what is in the air: the rays, or the words on their way back, and over them the skills. */
export function paintBlast(
  ink: Ink,
  atlas: GlyphAtlas,
  portrait: PortraitLetters,
  words: readonly Word[],
  blast: Blast,
  since: number
) {
  const scale = portrait.size / ATLAS_FONT_SIZE;
  const print = (
    word: Word,
    at: Flung,
    tone: number,
    shown: (i: number) => number,
    [offX, offY]: readonly number[] = [0, 0]
  ) => {
    const [cos, sin] = [Math.cos(at.angle) * at.size, Math.sin(at.angle) * at.size];
    for (let i = word.from; i < word.to; i++) {
      const glyph = atlas.glyphs.get(portrait.chars[i]);
      if (!glyph) continue;
      const along = portrait.x[i] - word.x;
      const [x, y] = [at.x + along * cos + offX, at.y + along * sin + offY];
      ink.letter(x, y, at.angle, at.size * scale, glyph.x, glyph.width, tone, shown(i));
    }
  };
  words.forEach((word, i) => {
    const at = flungAt(blast, word, i, since);
    if (at) print(word, at, 1, (letter) => at.shown * lerp(1, portrait.alpha[letter], at.home));
  });
  for (const skill of blast.skills) {
    const at = skillAt(blast, skill, since);
    if (!at) continue;
    for (const side of AROUND) print(skill.word, at, 0, () => at.shown, side);
    print(skill.word, at, 1, () => at.shown);
  }
}
