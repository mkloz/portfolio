import { chronosProject } from './chronos.ts';
import { citywheelsProject } from './citywheels.ts';
import { findafewProject } from './findafew.ts';
import type { Project } from './project.ts';
import { ueventProject } from './uevent.ts';
import { usofProject } from './usof.ts';
import { websterProject } from './webster.ts';

export type { Demo, GalleryItem, Project } from './project.ts';

/** In the order of `projectSummaries`, the strongest first. */
export const projects: Project[] = [
  findafewProject,
  ueventProject,
  websterProject,
  chronosProject,
  usofProject,
  citywheelsProject
];
