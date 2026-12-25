import { chronosProject } from './chronos';
import { citywheelsProject } from './citywheels';
import { findafewProject } from './findafew';
import type { Project } from './project';
import { ueventProject } from './uevent';
import { usofProject } from './usof';
import { websterProject } from './webster';

export type { Demo, GalleryItem, Project } from './project';

/** In the order of `projectSummaries`, the strongest first. */
export const projects: Project[] = [
  findafewProject,
  ueventProject,
  websterProject,
  chronosProject,
  usofProject,
  citywheelsProject
];
