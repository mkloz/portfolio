import type { CSSProperties } from 'react';

import { projectRows, projectSlugs } from '@/data/cinematic/home-reel';
import { projectSummaries, type ProjectSummary } from '@/data/project-summaries';
import { getProjectAccent } from '@/lib/project-accent';

/** What the phone's rows and the desktop's sheets are both given. */
export interface ProjectListProps {
  activeIndex: number;
  onOpen: (index: number) => void;
}

export const PICTURE_SIZES = '(max-width: 1023px) calc(100vw - 2.5rem), (max-width: 1440px) calc(66vw - 7rem), 52rem';

export const projectPeriod = (project: ProjectSummary) => {
  const index = projectSlugs.findIndex((slug) => slug === project.slug);
  return projectRows[index]?.years ?? project.year;
};

export const ownColor = (project: ProjectSummary) => ({ '--own': getProjectAccent(project.slug) }) as CSSProperties;

/** The project a step away, round and round. Its button takes the focus once it is there. */
export const focusBeside = (index: number, step: number) => {
  const next = (index + step + projectSummaries.length) % projectSummaries.length;
  window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-project-index="${next}"]`)?.focus());
  return next;
};
