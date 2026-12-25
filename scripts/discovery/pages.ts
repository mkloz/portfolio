import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { Plugin, Rolldown } from 'vite';

import { footer } from '../../src/data/cinematic/home-copy.ts';
import { skillGroups } from '../../src/data/cinematic/home-skills.ts';
import {
  type DiscoveryRoute,
  discoveryRoutes,
  imageAlt,
  notFoundDiscoveryRoute,
  robotsFor,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL
} from '../../src/data/discovery.ts';
import { ME } from '../../src/data/me.ts';
import { aboutProject, projectSummaries } from '../../src/data/project-summaries.ts';
import { type Project, projects } from '../../src/data/projects/index.ts';
import { structuredDataOf } from './structured-data.ts';

/**
 * What the build writes for those who do not run the site's scripts: search engines, link previews, assistants, and
 * browsers with scripts off. Each route gets a document of its own with its head and its text.
 */

const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const absoluteRouteUrl = (route: DiscoveryRoute) => new URL(route.path === '/' ? '/' : route.path, SITE_URL).href;

const renderDiscoveryHead = (route: DiscoveryRoute) => {
  const canonicalUrl = absoluteRouteUrl(route);
  const structuredData = JSON.stringify(structuredDataOf(route)).replaceAll('<', '\\u003c');

  return `<!-- discovery:start -->
  <title>${escapeHtml(route.title)}</title>
  <meta name="description" content="${escapeHtml(route.description)}" />
  <meta name="author" content="${SITE_NAME}" />
  <meta name="robots" content="${robotsFor(route)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="${route.kind === 'project' ? 'article' : 'website'}" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:locale" content="en_GB" />
  <meta property="og:title" content="${escapeHtml(route.title)}" />
  <meta property="og:description" content="${escapeHtml(route.description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(route.image)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(imageAlt(route))}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(route.title)}" />
  <meta name="twitter:description" content="${escapeHtml(route.description)}" />
  <meta name="twitter:image" content="${escapeHtml(route.image)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(imageAlt(route))}" />
  <script id="portfolio-structured-data" type="application/ld+json" data-page="${escapeHtml(route.path)}">${structuredData}</script>
  <!-- discovery:end -->`;
};

const link = (href: string, words: string) => `<a href="${escapeHtml(href)}">${escapeHtml(words)}</a>`;
const list = (items: readonly string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
const paragraph = (words: string) => `<p>${escapeHtml(words)}</p>`;

/** The same menu on every page, so that each of them leads to all the others. */
const renderMenu = (route: DiscoveryRoute) =>
  `<nav aria-label="Pages">${list([
    ...(route.kind === 'home' ? [] : [link('/', SITE_NAME)]),
    ...projectSummaries
      .filter(({ slug }) => slug !== route.projectSlug)
      .map(({ slug, title }) => link(`/projects/${slug}`, title))
  ])}</nav>`;

const contacts = `<h2>${escapeHtml(footer.heading)}</h2>${list([
  link(`mailto:${ME.email}`, ME.email),
  link(footer.phoneHref, footer.phone),
  // The arrows say on the page that a link leaves it.
  ...footer.elsewhere.map(([name, href]) => link(href, name.replace(' ↗', '')))
])}`;

/** A project's page as text, under the headings that the page has. */
const renderProject = (project: Project) => {
  const { title, website, github, highlights, developmentJourney, detailedTechnologies } = project;
  const code = github.filter((repository) => !repository.private);
  return `<h1>${escapeHtml(title)}</h1>
      ${paragraph(aboutProject(project))}
      ${paragraph(`${project.category}, ${project.yearRange ?? project.year}, ${project.linesOfCode} lines of code`)}
      ${list([
        ...(website ? [link(website, 'Open the live site')] : []),
        ...code.map((repository) => link(repository.link, `${repository.name} code`))
      ])}
      <h2>What it does</h2>
      ${highlights.map((item) => `<h3>${escapeHtml(item.title)}</h3>${paragraph(item.description)}`).join('')}
      <h2>How I built it</h2>
      ${developmentJourney
        .map(
          (step) =>
            `<h3>${escapeHtml(step.title)}</h3>${list([
              ...step.decisions.map(({ decision, reasoning }) => `${escapeHtml(decision)}. ${escapeHtml(reasoning)}`),
              ...step.achievements.map(escapeHtml)
            ])}`
        )
        .join('')}
      <h2>Tools</h2>
      ${paragraph(detailedTechnologies.map(({ name }) => name).join(', '))}`;
};

const renderHome = () => `<h1>${SITE_NAME}</h1>
      ${paragraph(SITE_DESCRIPTION)}
      <h2>Selected work</h2>
      ${projectSummaries
        .map(
          (project) => `<h3>${link(`/projects/${project.slug}`, project.title)}</h3>${paragraph(aboutProject(project))}`
        )
        .join('')}
      <h2>Skills</h2>
      ${list(skillGroups.map(([name, skills]) => escapeHtml(`${name}: ${skills.join(', ')}`)))}`;

const renderFallback = (route: DiscoveryRoute) => {
  const project = projects.find(({ slug }) => slug === route.projectSlug);
  const text = project
    ? renderProject(project)
    : route.kind === 'home'
      ? renderHome()
      : `<h1>${escapeHtml(route.title.split(' | ')[0])}</h1>${paragraph(route.description)}`;
  return `<div data-discovery-fallback>
    ${renderMenu(route)}
    <main>
      ${text}
    </main>
    <footer>${contacts}</footer>
  </div>`;
};

/** Where home is the simple page: the same visitors as in index.html. */
const SIMPLE_HOME =
  'not all and (min-width: 1024px) and (min-height: 600px) and (hover: hover) and (pointer: fine), (prefers-reduced-motion: reduce)';

/** The files of the page itself, which the browser would learn of only once the entry script has come and run. */
const renderPreloads = ({ kind, projectSlug }: DiscoveryRoute, bundle: Rolldown.OutputBundle) => {
  const pages: Partial<Record<DiscoveryRoute['kind'], string[]>> = {
    home: ['pages/home/index.tsx'],
    project: [
      'pages/project-detail/route.tsx',
      'pages/project-detail/project-pages.tsx',
      `data/projects/${projectSlug}.ts`
    ]
  };
  const files = new Set<string>();
  const add = (name: string) => {
    const chunk = bundle[name];
    if (chunk?.type !== 'chunk' || chunk.isEntry || files.has(name)) return;
    files.add(name);
    chunk.viteMetadata?.importedCss.forEach((css) => files.add(css));
    chunk.imports.forEach(add);
  };
  for (const page of pages[kind] ?? []) {
    const chunk = Object.values(bundle).find(
      (file) => file.type === 'chunk' && file.moduleIds.some((id) => id.endsWith(`/src/${page}`))
    );
    if (!chunk) throw new Error(`There is no script with ${page} in it.`);
    add(chunk.fileName);
  }
  const media = kind === 'home' ? ` media="${SIMPLE_HOME}"` : '';
  return [...files]
    .map(
      (file) =>
        `  <link rel="${file.endsWith('.css') ? 'preload" as="style' : 'modulepreload'}" crossorigin href="/${file}"${media} />\n`
    )
    .join('');
};

const renderRouteDocument = (source: string, route: DiscoveryRoute, bundle: Rolldown.OutputBundle) => {
  const withHead = source.replace(
    /<!-- discovery:start -->[\s\S]*?<!-- discovery:end -->/u,
    renderDiscoveryHead(route)
  );
  const emptyRoot = '<div id="root"></div>';
  if (!withHead.includes(emptyRoot)) throw new Error(`There is no empty root to write ${route.path} into.`);
  const withFallback = withHead
    .replace(emptyRoot, `<div id="root">${renderFallback(route)}</div>`)
    .replace('</head>', `${renderPreloads(route, bundle)}</head>`);
  return route.kind === 'home' ? withFallback : withFallback.replace(/\s*<link[^>]*data-home-only[^>]*\/>/u, '');
};

const renderRobotsTxt = () => `User-agent: *
Allow: /
Disallow: /contact/success

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;

const renderSitemapXml = () => {
  /** The page's own pictures, which no crawler finds behind the gallery's buttons. */
  const pictures = ({ projectSlug }: DiscoveryRoute) =>
    (projects.find(({ slug }) => slug === projectSlug)?.gallery ?? [])
      .map(
        ({ image }) => `<image:image><image:loc>${escapeHtml(new URL(image, SITE_URL).href)}</image:loc></image:image>`
      )
      .join('');
  const rows = discoveryRoutes
    .filter((route) => route.indexable)
    .map((route) => `  <url><loc>${escapeHtml(absoluteRouteUrl(route))}</loc>${pictures(route)}</url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${rows}
</urlset>
`;
};

const renderLlmsTxt = () => {
  const projectLinks = projectSummaries
    .map((project) => `- [${project.title}](${SITE_URL}/projects/${project.slug}): ${aboutProject(project)}`)
    .join('\n');

  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

The portfolio of ${ME.name}. Each project has a page with what it does, how it was built, what it was built with and where the code is.

## Main pages

- [Home](${SITE_URL}/): the six projects, one of them taken apart layer by layer, the skills and the contacts.
${projectLinks}

## More

- [The same with more detail](${SITE_URL}/llms-full.txt)
- [The projects as JSON](${SITE_URL}/portfolio.json)
- [Sitemap](${SITE_URL}/sitemap.xml)
`;
};

const renderLlmsFullTxt = () => {
  const projectSections = projects
    .map((project) => {
      const repositories = project.github.map((repository) => `- ${repository.name}: ${repository.link}`).join('\n');
      return `## ${project.title}

URL: ${SITE_URL}/projects/${project.slug}
Year: ${project.year}
Category: ${project.category}
Summary: ${aboutProject(project)}
Technologies: ${project.detailedTechnologies.map(({ name }) => name).join(', ')}
Live: ${project.website ?? 'no'}
Repositories:
${repositories}

What it does:
${project.highlights.map(({ title, description }) => `- ${title}: ${description}`).join('\n')}

How it was built:
${project.developmentJourney
  .flatMap(({ title, decisions }) =>
    decisions.map(({ decision, reasoning }) => `- ${title}, ${decision}: ${reasoning}`)
  )
  .join('\n')}`;
    })
    .join('\n\n');

  return `# ${SITE_NAME}: the projects in more detail

${SITE_DESCRIPTION}

Role: ${ME.title}
Location: ${ME.location.city}, ${ME.location.country}
GitHub: ${ME.social.github}
LinkedIn: ${ME.social.linkedin}

The text below comes from the same files as the website.

${projectSections}

## Private repositories

Findafew's repositories are named here but can't be opened.
`;
};

/** Where to write about a hole in the site. It has to say until when it holds: a year from each build. */
const renderSecurityTxt = () => {
  const until = new Date();
  until.setUTCFullYear(until.getUTCFullYear() + 1);
  return `Contact: mailto:${ME.email}
Expires: ${until.toISOString()}
Preferred-Languages: en, uk
Canonical: ${SITE_URL}/.well-known/security.txt
`;
};

const renderPortfolioJson = () =>
  JSON.stringify(
    {
      schemaVersion: 1,
      canonicalUrl: SITE_URL,
      person: {
        name: ME.name,
        role: ME.title,
        location: `${ME.location.city}, ${ME.location.country}`,
        profiles: { github: ME.social.github, linkedin: ME.social.linkedin }
      },
      projects: projectSummaries.map((project) => ({
        title: project.title,
        slug: project.slug,
        url: `${SITE_URL}/projects/${project.slug}`,
        year: project.year,
        category: project.category,
        description: aboutProject(project),
        technologies: project.technologies,
        repositories: project.github
      }))
    },
    null,
    2
  );

export const discoveryAssets = (): Plugin => {
  let outputDirectory = '';
  let bundle: Rolldown.OutputBundle = {};
  return {
    name: 'portfolio-discovery-assets',
    apply: 'build',
    configResolved({ root, build }) {
      outputDirectory = path.resolve(root, build.outDir);
    },
    writeBundle(_options, written) {
      bundle = written;
    },
    async closeBundle() {
      const builtIndex = await readFile(path.join(outputDirectory, 'index.html'), 'utf8');

      for (const route of discoveryRoutes) {
        const document = renderRouteDocument(builtIndex, route, bundle);
        const routeFile =
          route.path === '/'
            ? path.join(outputDirectory, 'index.html')
            : path.join(outputDirectory, `${route.path.slice(1)}.html`);
        await mkdir(path.dirname(routeFile), { recursive: true });
        await writeFile(routeFile, document);
      }

      await writeFile(
        path.join(outputDirectory, '404.html'),
        renderRouteDocument(builtIndex, notFoundDiscoveryRoute, bundle)
      );
      await Promise.all([
        writeFile(path.join(outputDirectory, 'robots.txt'), renderRobotsTxt()),
        writeFile(path.join(outputDirectory, 'sitemap.xml'), renderSitemapXml()),
        writeFile(path.join(outputDirectory, 'llm.txt'), renderLlmsTxt()),
        writeFile(path.join(outputDirectory, 'llms.txt'), renderLlmsTxt()),
        writeFile(path.join(outputDirectory, 'llms-full.txt'), renderLlmsFullTxt()),
        mkdir(path.join(outputDirectory, '.well-known'), { recursive: true }).then(() =>
          writeFile(path.join(outputDirectory, '.well-known/security.txt'), renderSecurityTxt())
        ),
        writeFile(
          path.join(outputDirectory, 'humans.txt'),
          `${SITE_NAME}\nRole: ${ME.title}\nSource: ${ME.social.github}/portfolio\nCanonical: ${SITE_URL}\n`
        ),
        writeFile(path.join(outputDirectory, 'portfolio.json'), `${renderPortfolioJson()}\n`)
      ]);
    }
  };
};
