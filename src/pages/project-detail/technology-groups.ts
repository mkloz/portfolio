import { CloudCog, Code2, Database, Layers3, ServerCog, Wrench } from 'lucide-react';

import type { Project } from '@/data/projects';
import { SYSTEM_EFFECTS, type SystemEffect } from '@/data/system-effects';
import type { Technology } from '@/data/technologies';

export type TechnologyCategory = Technology['category'];

const GROUP_ORDER: TechnologyCategory[] = ['Frontend', 'Backend', 'Database', 'DevOps', 'Tools', 'Full-Stack'];

/** A project's tools by the part of the product they serve, the ones its card names first. */
export const getProjectTechnologyGroups = ({ technologies, detailedTechnologies }: Project) => {
  const named = technologies.flatMap((name) => detailedTechnologies.filter((technology) => technology.name === name));
  const all = [...new Set([...named, ...detailedTechnologies])];
  return GROUP_ORDER.map((group) => ({
    name: group,
    technologies: all.filter(({ category }) => category === group).map(({ name }) => name)
  })).filter((group) => group.technologies.length > 0);
};

export type TechnologyGroup = ReturnType<typeof getProjectTechnologyGroups>[number];

/** How each group is shown: the picture behind it, what the picture does under the pointer, and a phone's icon. */
export const PROJECT_SYSTEM_META: Record<
  TechnologyCategory,
  { effect: SystemEffect; image: string; icon: typeof Code2 }
> = {
  Frontend: { effect: SYSTEM_EFFECTS.Frontend, image: '/editorial/project-system-frontend.webp', icon: Code2 },
  Backend: { effect: SYSTEM_EFFECTS.Backend, image: '/editorial/project-system-backend.webp', icon: ServerCog },
  Database: { effect: SYSTEM_EFFECTS.Database, image: '/editorial/project-system-database.webp', icon: Database },
  DevOps: { effect: SYSTEM_EFFECTS.DevOps, image: '/editorial/project-system-devops.webp', icon: CloudCog },
  Tools: { effect: SYSTEM_EFFECTS.Tools, image: '/editorial/project-system-tools.webp', icon: Wrench },
  'Full-Stack': { effect: SYSTEM_EFFECTS['Full-Stack'], image: '/editorial/systems-workbench.webp', icon: Layers3 }
};
