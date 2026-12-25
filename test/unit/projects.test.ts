import { describe, expect, it } from 'vitest';

import { getNextPriorityProject, getProjectPriorityRank, projectSummaries } from '@/data/project-summaries';
import { projects } from '@/data/projects';
import { hasTrick } from '@/pages/project-detail/name-tricks';

describe('projects', () => {
  const slugs = ['findafew', 'uevent', 'webster', 'chronos', 'usof', 'citywheels'];

  it('stand in one order, strongest first, on every page', () => {
    expect(projects.map(({ slug }) => slug)).toEqual(slugs);
    expect(projectSummaries.map(({ slug }) => slug)).toEqual(slugs);
    expect(getProjectPriorityRank('uevent')).toBe(2);
  });

  it('lead from one to the next, and from the last back to the first', () => {
    expect(slugs.map((slug) => getNextPriorityProject(slug)?.slug)).toEqual([...slugs.slice(1), slugs[0]]);
  });

  it('name on their card only tools their page lists', () => {
    for (const { technologies, detailedTechnologies } of projects)
      expect(detailedTechnologies.map(({ name }) => name)).toEqual(expect.arrayContaining(technologies));
  });

  it('each have something their name does', () => {
    expect(slugs.filter((slug) => !hasTrick(slug))).toEqual([]);
  });
});
