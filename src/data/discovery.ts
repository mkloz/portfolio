import { ME } from './me.ts';
import { aboutProject, projectSummaries } from './project-summaries.ts';

export const SITE_URL = 'https://www.mkloz.com';
export const SITE_NAME = 'Mykhailo Kloz';
export const SITE_DESCRIPTION =
  'Full-stack engineer in Manchester. I build web apps with TypeScript, React, NestJS and PostgreSQL. Here are six of them, and how they work.';
const SITE_IMAGE = `${SITE_URL}/social-card.jpg`;
const PERSON_IMAGE = `${SITE_URL}/editorial/portrait-screenprint-480.webp`;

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
  return project ? `Screenshot of ${project.title}` : `${SITE_NAME}, full-stack engineer in Manchester`;
};

const absoluteUrl = (value: string) => (value.startsWith('http') ? value : `${SITE_URL}${value}`);

export const discoveryRoutes: DiscoveryRoute[] = [
  {
    path: '/',
    title: `${SITE_NAME} | Full-stack engineer`,
    description: SITE_DESCRIPTION,
    image: SITE_IMAGE,
    indexable: true,
    kind: 'home'
  },
  ...projectSummaries.map((project) => ({
    path: `/projects/${project.slug}`,
    title: `${project.title} | ${SITE_NAME}`,
    description: aboutProject(project),
    image: absoluteUrl(typeof project.image === 'string' ? project.image : project.image.dark),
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

export const getDiscoveryStructuredData = (route: DiscoveryRoute): Record<string, unknown>[] => {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: ME.name,
    url: SITE_URL,
    image: PERSON_IMAGE,
    jobTitle: ME.title,
    sameAs: [ME.social.github, ME.social.linkedin]
  };

  if (route.kind === 'home') {
    return [
      person,
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        author: { '@type': 'Person', name: ME.name }
      }
    ];
  }

  if (route.kind === 'project' && route.projectSlug) {
    const project = projectSummaries.find((item) => item.slug === route.projectSlug);
    if (project) {
      return [
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareSourceCode',
          name: project.title,
          description: aboutProject(project),
          url: `${SITE_URL}${route.path}`,
          image: route.image,
          dateCreated: String(project.year),
          author: { '@type': 'Person', name: ME.name, url: SITE_URL },
          programmingLanguage: project.technologies,
          codeRepository: project.github
            .filter((repository) => !repository.private)
            .map((repository) => repository.link)
        }
      ];
    }
  }

  return [];
};
