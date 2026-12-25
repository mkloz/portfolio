import { describe, expect, test } from 'vitest';

import { accessibleProcess, accessibleSkills, matchingCopy } from '@/data/cinematic/home-copy';
import { layers, matchingFormula, pipelineGates } from '@/data/cinematic/home-process';
import { schema } from '@/data/cinematic/home-schema';
import { skillGroups } from '@/data/cinematic/home-skills';
import { ALL_TESTS } from '@/pages/cinematic/home/process/test-counts';

// Screen readers get text in place of the canvases and drawings; these keep that text to what is drawn.
const summary = accessibleProcess.paragraphs.join(' ');
const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const plural = (word: string) => (word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`);

describe('the summary of the build names what the section draws', () => {
  test('every layer', () => {
    for (const [layer] of layers) expect(summary).toContain(`${layer}:`);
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

  test('the counts that the build draws', () => {
    expect(summary).toContain(`${schema.nodes.length} tables`);
    // The core stands among the modules and is not one.
    expect(summary).toContain(`${schema.use.length - 1} NestJS modules`);
    expect(summary).toContain(`${schema.use.reduce((sum, [, routes]) => sum + routes, 0)} HTTP routes`);
    expect(summary).toContain(`${ALL_TESTS.toLocaleString('en-GB')} tests`);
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
