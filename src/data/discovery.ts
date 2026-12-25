import { ME } from './me.ts';
import { aboutProject, projectSummaries } from './project-summaries.ts';

export const SITE_URL = 'https://www.mkloz.com';
export const SITE_NAME = 'Mykhailo Kloz';
export const SITE_DESCRIPTION =
  'Full-stack engineer in Manchester. I build web apps with TypeScript, React, NestJS and PostgreSQL. Here are six of them, and how they work.';
const SITE_IMAGE = `${SITE_URL}/social-card.jpg`;

export interface DiscoveryRoute {
  path: string;
  title: string;
  description: string;
  image: string;
  indexable: boolean;
  kind: 'home' | 'project' | 'utility' | 'not-found';
  projectSlug?: string;
}

/** What the picture of a link to the page shows. */
export const imageAlt = (route: DiscoveryRoute) => {
  const project = projectSummaries.find(({ slug }) => slug === route.projectSlug);
  return project
    ? `${project.title}: ${project.tagline} By ${SITE_NAME}`
    : `${SITE_NAME}, full-stack engineer in Manchester`;
};

/** A large picture beside the result, and as much of the text as fits. */
export const robotsFor = ({ indexable }: DiscoveryRoute) =>
  indexable ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow, noarchive';

export const discoveryRoutes: DiscoveryRoute[] = [
  {
    path: '/',
    title: `${SITE_NAME} | ${ME.title} in ${ME.location.city}`,
    description: SITE_DESCRIPTION,
    image: SITE_IMAGE,
    indexable: true,
    kind: 'home'
  },
  ...projectSummaries.map((project) => ({
    path: `/projects/${project.slug}`,
    title: `${project.title}, ${project.kind.charAt(0).toLowerCase()}${project.kind.slice(1)} | ${SITE_NAME}`,
    description: aboutProject(project),
    // Drawn by scripts/discovery/social-cards.mjs: the pictures of the projects are WebP, which LinkedIn does not show.
    image: `${SITE_URL}/social/${project.slug}.jpg`,
    indexable: true,
    kind: 'project' as const,
    projectSlug: project.slug
  })),
  {
    path: '/contact/success',
    title: `Message received | ${SITE_NAME}`,
    description: 'Thank you. Your message has arrived.',
    image: SITE_IMAGE,
    indexable: false,
    kind: 'utility'
  }
];

export const notFoundDiscoveryRoute: DiscoveryRoute = {
  path: '/404',
  title: `Page not found | ${SITE_NAME}`,
  description: "This page doesn't exist.",
  image: SITE_IMAGE,
  indexable: false,
  kind: 'not-found'
};

export const getDiscoveryRoute = (pathname: string): DiscoveryRoute =>
  discoveryRoutes.find((route) => route.path === pathname.replace(/\/$/u, '') || route.path === pathname) ??
  notFoundDiscoveryRoute;
