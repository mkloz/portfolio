import { describe, expect, it } from 'vitest';

import {
  BLAST_MS,
  blastFrom,
  flungAt,
  FORMS,
  holeAt,
  isGone,
  skillAt,
  wordsOf
} from '@/pages/cinematic/home/skills/portrait-blast';
import { createPortraitLetters } from '@/pages/cinematic/home/skills/portrait-letters';
import { createRibbons } from '@/pages/cinematic/home/skills/ribbon-paths';

const portrait = createPortraitLetters(createRibbons(), { capital: 0.86, advance: () => 0.47 });
const words = wordsOf(portrait);
const POINT = { x: 720, y: 620 };
/** As many presses as it takes to see each set of skills, and one from the side. */
const blasts = [0, 1, 2, 3]
  .map((presses) => blastFrom(POINT, 0, words, presses))
  .concat(blastFrom({ x: 860, y: 480 }, 0, words));
type Blast = (typeof blasts)[number];

/** What of the skills lies on another then. */
function touching(blast: Blast, since: number, high: number) {
  const boxes = blast.skills.map((skill) => {
    const at = skillAt(blast, skill, since);
    if (!at) throw new Error(`${skill.word.name} is not there.`);
    return { name: skill.word.name, x: at.x, y: at.y, half: skill.word.half * at.size, high: high * at.size };
  });
  return boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter((b) => Math.abs(a.x - b.x) < a.half + b.half - 1 && Math.abs(a.y - b.y) < a.high + b.high - 1)
      .map((b) => `${a.name} on ${b.name}`)
  );
}

describe('the portrait going off', () => {
  it('opens skills that are whole, and others the next time', () => {
    for (const { skills } of blasts) {
      expect(skills).toHaveLength(12);
      expect(new Set(skills.map(({ word }) => word.name)).size).toBe(12);
      expect(skills.every(({ word }) => word.whole)).toBe(true);
    }
    const [first, second] = blasts.map(({ skills }) => skills.map(({ word }) => word.name));
    expect(first).toEqual(expect.arrayContaining(['TYPESCRIPT', 'REACT']));
    expect(second.filter((name) => first.includes(name))).toEqual([]);
  });

  it('keeps them off each other, off what is written, and then in a pile on the ground', () => {
    for (const blast of blasts) {
      expect(touching(blast, 590, 4.5)).toEqual([]);
      const lie = Math.min(...blast.skills.map(({ back }) => back)) - 1;
      expect(touching(blast, lie, 4.5)).toEqual([]);
      for (const skill of blast.skills) {
        for (const since of [590, lie]) {
          const at = skillAt(blast, skill, since);
          const half = skill.word.half * (at?.size ?? 0);
          expect((at?.x ?? 0) - half).toBeGreaterThan(276);
          expect((at?.x ?? 0) + half).toBeLessThan(1222);
        }
        expect(skill.lies.y).toBeGreaterThan(560);
        expect(skill.lands).toBeLessThan(lie - 200);
      }
    }
  });

  it('never jumps: a skill goes on from where it was', () => {
    for (const blast of blasts)
      for (const skill of blast.skills)
        for (let since = 300; since < skill.back + 200; since += 4) {
          const [a, b] = [skillAt(blast, skill, since), skillAt(blast, skill, since + 4)];
          if (a && b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(24);
        }
  });

  it('has every word back in its place before the photo is whole', () => {
    for (const blast of blasts) {
      expect(isGone(blast, 700)).toBe(true);
      words.forEach((word, i) => {
        const back = flungAt(blast, word, i, FORMS + 220);
        if (!back) throw new Error(`${word.name} did not come back.`);
        expect(Math.hypot(back.x - word.x, back.y - word.y)).toBeLessThan(0.5);
      });
      expect(holeAt(blast, 0)).toBeNull();
      const whole = holeAt(blast, BLAST_MS);
      expect(whole?.only).toBe(true);
      for (const { x, y } of words)
        expect(Math.hypot(x - (whole?.x ?? 0), y - (whole?.y ?? 0))).toBeLessThan(whole?.radius ?? 0);
    }
  });
});
