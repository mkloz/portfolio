import { describe, expect, it } from 'vitest';

import { projects } from '@/data/projects';
import { projectScene } from '@/pages/project-detail/project-scene';

// Only the names: nothing is loaded.
const files = new Set(Object.keys(import.meta.glob('/public/**/*.{avif,webp,png,jpg}')));

describe('what hangs behind a project’s page', () => {
  it.each(projects.map((project) => [project.slug, project] as const))(
    '%s has every picture it shows',
    (_, project) => {
      const { pictures, hanging } = projectScene(project);
      // The first is the project on a phone, which not every project has a picture of.
      expect(pictures.slice(1).every(Boolean)).toBe(true);
      for (const file of pictures.filter(Boolean)) expect(files).toContain(`/public${file}`);
      for (const { picture } of hanging) if (picture !== undefined) expect(pictures[picture]).toBeTruthy();
      // At least one picture is beside the list of what it does, where the page is otherwise empty.
      expect(hanging.some(({ beside, picture }) => beside === 'overview' && picture !== undefined)).toBe(true);
    }
  );
});
