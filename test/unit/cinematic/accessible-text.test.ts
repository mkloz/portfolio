import { describe, expect, test } from 'vitest';

import { projectDetails, projectNumbers } from '@/data/cinematic/findafew';
import { accessibleProcess, accessibleSkills, matchingCopy } from '@/data/cinematic/home-copy';
import { matchingFormula, pipelineGates, processActs } from '@/data/cinematic/home-process';
import { projectRows } from '@/data/cinematic/home-reel';
import { schema } from '@/data/cinematic/home-schema';
import { skillGroups } from '@/data/cinematic/home-skills';

// Screen readers get text in place of the canvases and drawings; these keep that text to what is drawn.
const summary = accessibleProcess.paragraphs.join(' ');
const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const plural = (word: string) => (word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`);

describe('the summary of the build names what the section draws', () => {
  test('every act on the ruler', () => {
    for (const [act] of processActs) expect(summary).toContain(act);
  });

  test('every core table of the data act', () => {
    // A table goes by its last one or two words: GroupProposalPairScore is "pair scores".
    for (const { n } of schema.tables) {
      const words = n.split(/(?=[A-Z])/).map((word) => word.toLowerCase());
      const name = words
        .slice(-2, -1)
        .concat(plural(words[words.length - 1]))
        .join(' ');
      expect(summary, n).toContain(name);
    }
  });

  test('the counts the schema and the Findafew page draw', () => {
    expect(summary).toContain(`${schema.nodes.length} tables`);
    expect(summary).toContain(`${schema.mods.length} NestJS modules`);
    const routes = projectNumbers.find(([, caption]) => caption === 'HTTP routes');
    expect(summary).toContain(`${routes?.[0]} HTTP routes`);
    const tests = projectDetails.findafew.facts.find(([term]) => term === 'Tests');
    expect(summary).toContain(`${tests?.[1]} tests`);
    expect(summary).toContain(`width ${matchingCopy.beamWidth}`);
  });

  test('the matching weights of the drawn formula', () => {
    const weights = [...matchingFormula.matchAll(/(\d+)·(\w+)/g)];
    expect(weights).toHaveLength(3);
    for (const [, weight, part] of weights) expect(summary).toMatch(new RegExp(`${weight}% [^,;)]*${part}`));
  });

  test('every pipeline gate, and how many there are', () => {
    expect(summary).toContain(`${COUNT_WORDS[pipelineGates.length]} checks side by side`);
    for (const [gate] of pipelineGates) {
      expect(summary, gate).toContain(
        gate
          .toLowerCase()
          .replace(/^production /, '')
          .replace(/ tests$/, '')
      );
    }
  });

  test('the reel that follows, in order', () => {
    const titles = projectRows.map(([title]) => title);
    expect(summary).toContain(`${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}`);
  });
});

describe('the list of skills', () => {
  test('names every skill the canvas draws, in its groups and order', () => {
    expect(accessibleSkills.map(({ name }) => name)).toEqual(skillGroups.map(([name]) => name));
    accessibleSkills.forEach(({ items }, group) => {
      expect(items.map((item) => item.split(', used in ')[0])).toEqual(skillGroups[group][1]);
    });
  });

  test('says which projects use each skill', () => {
    const items = accessibleSkills.flatMap(({ items }) => items);
    expect(items).toContain('TypeScript, used in all six projects');
    expect(items).toContain('Next.js, used in Citywheels');
    expect(items).toContain('Axios, used in Usof and Citywheels');
    expect(items).toContain('Vite, used in Findafew, UEvent, Webster, Chronos and Usof');
  });
});
