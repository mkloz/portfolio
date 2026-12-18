import type { Project } from '@/data/projects';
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
