import { cv } from '../../src/data/cv.ts';
import { type DiscoveryRoute, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '../../src/data/discovery.ts';
import { ME } from '../../src/data/me.ts';
import { aboutProject, projectSummaries } from '../../src/data/project-summaries.ts';

const PERSON_IMAGE = `${SITE_URL}/editorial/portrait-screenprint-480.webp`;
const PERSON_ID = `${SITE_URL}/#person`;
const SITE_ID = `${SITE_URL}/#website`;
const SCHEMA = 'https://schema.org';

/** What the page says of itself to search engines, in the words of schema.org. */
export const structuredDataOf = (route: DiscoveryRoute): Record<string, unknown>[] => {
  if (route.kind === 'home') {
    return [
      {
        '@context': SCHEMA,
        '@type': 'ProfilePage',
        url: `${SITE_URL}/`,
        name: route.title,
        inLanguage: 'en-GB',
        isPartOf: { '@id': SITE_ID },
        mainEntity: {
          '@type': 'Person',
          '@id': PERSON_ID,
          name: ME.name,
          url: SITE_URL,
          image: PERSON_IMAGE,
          jobTitle: ME.title,
          description: cv.summary,
          address: { '@type': 'PostalAddress', addressLocality: ME.location.city, addressCountry: 'GB' },
          alumniOf: { '@type': 'CollegeOrUniversity', name: cv.education.school },
          knowsAbout: [...new Set(projectSummaries.flatMap(({ technologies }) => technologies))],
          sameAs: [ME.social.github, ME.social.linkedin]
        }
      },
      {
        '@context': SCHEMA,
        '@type': 'WebSite',
        '@id': SITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: 'en-GB',
        author: { '@id': PERSON_ID }
      },
      {
        '@context': SCHEMA,
        '@type': 'ItemList',
        name: 'Selected work',
        itemListElement: projectSummaries.map(({ slug, title }, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: title,
          url: `${SITE_URL}/projects/${slug}`
        }))
      }
    ];
  }

  const project = projectSummaries.find((item) => item.slug === route.projectSlug);
  if (!project) return [];
  const url = `${SITE_URL}${route.path}`;
  const repositories = project.github.filter((repository) => !repository.private).map(({ link }) => link);
  return [
    {
      '@context': SCHEMA,
      '@type': 'SoftwareSourceCode',
      '@id': `${url}#project`,
      name: project.title,
      headline: project.tagline,
      description: aboutProject(project),
      url,
      mainEntityOfPage: url,
      image: route.image,
      dateCreated: (project.yearRange ?? String(project.year)).slice(0, 4),
      inLanguage: 'en-GB',
      author: { '@type': 'Person', '@id': PERSON_ID, name: ME.name, url: SITE_URL },
      programmingLanguage: 'TypeScript',
      keywords: project.technologies.join(', '),
      ...(repositories.length > 0 && { codeRepository: repositories })
    },
    {
      '@context': SCHEMA,
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: project.title, item: url }
      ]
    }
  ];
};
