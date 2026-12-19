import { CloudCog, Code2, Database, Layers3, ServerCog, Wrench } from 'lucide-react';

import type { Project } from '@/data/projects';
import { SYSTEM_EFFECT_META } from '@/data/system-effects';
import { getTechnologyByName } from '@/data/technologies';

const TECHNOLOGY_GROUP_ORDER = ['Frontend', 'Backend', 'Database', 'DevOps', 'Tools', 'Full-Stack'];

export type TechnologyCategory = Project['detailedTechnologies'][number]['category'];

const EXTRA_TECHNOLOGY_CATEGORIES: Record<string, TechnologyCategory> = {
  'ci/cd': 'DevOps',
  dayjs: 'Frontend',
  'google maps api': 'Frontend',
  'lucide react': 'Frontend',
  nodemon: 'Tools',
  openapi: 'Backend',
  postcss: 'Frontend',
  'react konva': 'Frontend',
  'react mail': 'Frontend',
  s3: 'DevOps'
};

const TECHNOLOGY_NAME_ALIASES: Record<string, string> = {
  nestjs: 'NestJS',
  ts: 'TypeScript'
};

const normalizeTechnologyName = (name: string) => name.trim().toLowerCase().replace(/\./g, '');

export const getProjectTechnologyGroups = (project: Project) => {
  const groups = new Map<TechnologyCategory, string[]>();
  const detailedByName = new Map(
    project.detailedTechnologies.map((technology) => [normalizeTechnologyName(technology.name), technology])
  );

  const addTechnology = (name: string, category: TechnologyCategory) => {
    const technologies = groups.get(category) ?? [];
    if (!technologies.some((technology) => normalizeTechnologyName(technology) === normalizeTechnologyName(name))) {
      technologies.push(name);
      groups.set(category, technologies);
    }
  };

  project.technologies.forEach((name) => {
    const normalizedName = normalizeTechnologyName(name);
    const canonicalName = TECHNOLOGY_NAME_ALIASES[normalizedName] ?? name;
    const detailedTechnology = detailedByName.get(normalizeTechnologyName(canonicalName));
    const catalogTechnology = getTechnologyByName(canonicalName);
    const category =
      detailedTechnology?.category ??
      catalogTechnology?.category ??
      EXTRA_TECHNOLOGY_CATEGORIES[normalizedName] ??
      'Tools';
    addTechnology(detailedTechnology?.name ?? catalogTechnology?.name ?? name, category);
  });

  project.detailedTechnologies.forEach((technology) => addTechnology(technology.name, technology.category));

  return TECHNOLOGY_GROUP_ORDER.map((name) => ({
    name: name as TechnologyCategory,
    technologies: groups.get(name as TechnologyCategory) ?? []
  })).filter((group) => group.technologies.length > 0);
};

export type TechnologyGroup = ReturnType<typeof getProjectTechnologyGroups>[number];

/** How each group is shown: its colour and the picture behind it. */
export const PROJECT_SYSTEM_META: Record<
  TechnologyCategory,
  (typeof SYSTEM_EFFECT_META)[keyof typeof SYSTEM_EFFECT_META] & { image: string; icon: typeof Code2 }
> = {
  Frontend: { ...SYSTEM_EFFECT_META.Frontend, image: '/editorial/project-system-frontend.webp', icon: Code2 },
  Backend: { ...SYSTEM_EFFECT_META.Backend, image: '/editorial/project-system-backend.webp', icon: ServerCog },
  Database: { ...SYSTEM_EFFECT_META.Database, image: '/editorial/project-system-database.webp', icon: Database },
  DevOps: { ...SYSTEM_EFFECT_META.DevOps, image: '/editorial/project-system-devops.webp', icon: CloudCog },
  Tools: { ...SYSTEM_EFFECT_META.Tools, image: '/editorial/project-system-tools.webp', icon: Wrench },
  'Full-Stack': { ...SYSTEM_EFFECT_META['Full-Stack'], image: '/editorial/systems-workbench.webp', icon: Layers3 }
};
