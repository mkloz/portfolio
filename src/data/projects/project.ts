import { projectSummaries, type ProjectSummary } from '../project-summaries';
import type { Technology } from '../technologies';

interface KeyDecision {
  decision: string;
  reasoning: string;
}

type DevelopmentStepId = 'planning' | 'design' | 'database' | 'backend' | 'frontend' | 'deployment';

interface DevelopmentStep {
  id: DevelopmentStepId;
  title: string;
  duration: string;
  technologies: string[];
  decisions: KeyDecision[];
  achievements: string[];
}

export interface GalleryItem {
  title: string;
  image: string;
}

interface ProjectHighlight {
  title: string;
  description: string;
}

export interface Demo {
  link: string;
  device: 'desktop' | 'mobile' | 'tablet' | 'laptop';
  length: string;
  preview?: string;
}

/** What a project's own page says, on top of what its summary says everywhere. */
export interface Project extends ProjectSummary {
  status: 'In progress' | 'Completed' | 'Maintenance';
  website?: string;
  highlights: ProjectHighlight[];
  detailedTechnologies: Technology[];
  developmentJourney: DevelopmentStep[];
  gallery: GalleryItem[];
  demo?: Demo[];
}

/** The title, the description, the repositories and the rest that a page shares with the lists of projects. */
export function summaryOf(slug: string): ProjectSummary {
  const summary = projectSummaries.find((project) => project.slug === slug);
  if (!summary) throw new Error(`There is no project called ${slug}.`);
  return summary;
}
