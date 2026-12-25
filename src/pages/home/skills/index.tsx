import { ArrowUpRight, CloudCog, Code2, Database, ServerCog, Wrench } from 'lucide-react';
import { type CSSProperties, type PointerEvent, useRef, useState } from 'react';

import { Link } from '@/components/common/link';
import { SystemArtwork } from '@/components/common/system-artwork';
import { RollText } from '@/components/motion/roll-text';
import { projectTechnologyKeys, technologyKeyByName } from '@/data/cinematic/home-skills';
import { projectSummaries } from '@/data/project-summaries';
import { SYSTEM_EFFECT_META } from '@/data/system-effects';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { getProjectAccent } from '@/lib/project-accent';

const CATEGORIES = [
  {
    name: 'Frontend',
    ...SYSTEM_EFFECT_META.Frontend,
    icon: Code2,
    image: '/editorial/system-frontend-960.webp',
    technologies: [
      'React',
      'TypeScript',
      'Next.js',
      'Vite',
      'TanStack Router',
      'TanStack Query',
      'React Router',
      'Zustand',
      'React Hook Form',
      'Tailwind CSS',
      'Radix UI',
      'shadcn/ui',
      'Framer Motion',
      'GSAP',
      'Konva',
      'Recharts',
      'Google Maps API',
      'PWA'
    ]
  },
  {
    name: 'Backend',
    ...SYSTEM_EFFECT_META.Backend,
    icon: ServerCog,
    image: '/editorial/system-backend.webp',
    technologies: [
      'Node.js',
      'NestJS',
      'Express',
      'Prisma',
      'Socket.IO',
      'OpenAI API',
      'Stripe',
      'JWT',
      'Google OAuth',
      'Web Push',
      'Zod',
      'React Email',
      'Nodemailer',
      'Handlebars',
      'Pino',
      'Cron jobs'
    ]
  },
  {
    name: 'Database',
    ...SYSTEM_EFFECT_META.Database,
    icon: Database,
    image: '/editorial/system-database.webp',
    technologies: ['PostgreSQL', 'Redis', 'MongoDB', 'MySQL']
  },
  {
    name: 'DevOps',
    ...SYSTEM_EFFECT_META.DevOps,
    icon: CloudCog,
    image: '/editorial/system-devops.webp',
    technologies: [
      'Docker',
      'Docker Compose',
      'GitHub Actions',
      'Nginx',
      'Linux',
      'AWS',
      'AWS S3',
      'Oracle Cloud',
      'Cloudflare Pages',
      'Vercel',
      'PM2',
      'OpenTelemetry',
      'Sentry',
      'CodeQL',
      'Gitleaks'
    ]
  },
  {
    name: 'Tools',
    ...SYSTEM_EFFECT_META.Tools,
    icon: Wrench,
    image: '/editorial/system-tools.webp',
    technologies: [
      'Claude Code',
      'Codex',
      'v0',
      'Git',
      'Vitest',
      'Jest',
      'Playwright',
      'Testing Library',
      'Supertest',
      'Testcontainers',
      'Pact',
      'MSW',
      'axe-core',
      'Lighthouse',
      'Swagger',
      'ESLint',
      'Biome',
      'Oxlint',
      'Prettier',
      'Husky'
    ]
  }
] as const;

type Technology = keyof typeof technologyKeyByName;

/** Whether a project used a technology, as far as the site's own data says. */
const used = (slug: string, technology: Technology) =>
  !!projectTechnologyKeys[slug as keyof typeof projectTechnologyKeys]
    ?.split(' ')
    .includes(technologyKeyByName[technology]);

/** How far a finger goes sideways over the picture to change the slide. */
const SWIPE = 40;

export const Skills = () => {
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]['name']>('Frontend');
  const [selected, setSelected] = useState<Technology | null>(null);
  // What the visitor points at, a project or a technology: its relations stay lit and the rest steps back.
  const [pointed, setPointed] = useState<{ project?: string; technology?: Technology } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const selectCategory = (category: typeof activeCategory) => {
    if (category !== activeCategory) {
      setActiveCategory(category);
      setSelected(null);
      setPointed(null);
    }
  };
  // The pointer crosses other tabs on its way to one, and a slide does not change for each of them.
  const { schedule: previewCategory, cancel: cancelCategoryPreview } = useHoverIntent(selectCategory, 110);
  const projects = projectSummaries;
  const active = CATEGORIES.find((category) => category.name === activeCategory) ?? CATEGORIES[0];
  const evidenceProjects = projects.filter((project) =>
    selected ? used(project.slug, selected) : project.evidenceCategories.includes(activeCategory)
  );

  const activeIndex = CATEGORIES.findIndex((category) => category.name === activeCategory);
  const selectAdjacentCategory = (direction: number) => {
    cancelCategoryPreview();
    const nextIndex = (activeIndex + direction + CATEGORIES.length) % CATEGORIES.length;
    selectCategory(CATEGORIES[nextIndex].name);
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(`[data-skill-index="${nextIndex}"]`)?.focus()
    );
  };
  // A finger's swipe across the picture changes the slide as soon as it has gone far enough, once.
  const swipeSlide = (event: PointerEvent) => {
    const from = swipe.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < 1.5 * Math.abs(event.clientY - from.y)) return;
    swipe.current = null;
    selectCategory(CATEGORIES[(activeIndex - Math.sign(dx) + CATEGORIES.length) % CATEGORIES.length].name);
  };
  const point = (at: typeof pointed) => ({
    onPointerEnter: () => setPointed(at),
    onPointerLeave: () => setPointed(null),
    onFocus: (event: { currentTarget: Element }) => {
      if (event.currentTarget.matches(':focus-visible')) setPointed(at);
    },
    onBlur: () => setPointed(null)
  });

  return (
    <section id="skills" className="section-rule py-20 md:py-40">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="skills-rule pb-10 pt-5 md:pb-16">
          <h2 className="section-type">Skills</h2>
        </div>

        <div className="grid border-y border-rule-strong lg:grid-cols-12">
          <div
            className="column-guide grid grid-cols-5 lg:col-span-4 lg:block"
            role="tablist"
            aria-label="Technology groups">
            {CATEGORIES.map((category) => (
              <button
                key={category.name}
                data-skill-index={CATEGORIES.indexOf(category)}
                data-signal
                data-signal-color={category.color}
                role="tab"
                aria-selected={activeCategory === category.name}
                tabIndex={activeCategory === category.name ? 0 : -1}
                aria-controls="technology-list"
                onMouseEnter={() => previewCategory(category.name)}
                onMouseLeave={cancelCategoryPreview}
                onPointerDown={cancelCategoryPreview}
                onClick={() => selectCategory(category.name)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                    event.preventDefault();
                    selectAdjacentCategory(1);
                  }
                  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    selectAdjacentCategory(-1);
                  }
                }}
                data-on={activeCategory === category.name}
                className="key group flex min-h-14 items-center justify-center px-2 md:font-display md:text-2xl md:uppercase md:leading-none lg:min-h-20 lg:w-full lg:justify-between lg:border-b lg:border-rule-soft lg:px-5 lg:text-left lg:text-4xl lg:last:border-b-0 lg:[--bar:3rem] xl:min-h-24 xl:text-5xl">
                <category.icon className="size-5 md:hidden" aria-hidden="true" />
                <span className="sr-only md:not-sr-only">{category.name}</span>
                <span className="row-mark" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div
            id="technology-list"
            role="tabpanel"
            aria-label={active.name}
            className="grid min-h-[30rem] lg:col-span-8 lg:min-h-[36rem] lg:grid-rows-[1fr_auto]">
            <div
              // As tall as the longest list needs, so the page below keeps its place from slide to slide.
              className="touch-pan-y text-white [--slide:24rem] max-[429px]:[--slide:26rem] max-[374px]:[--slide:28.5rem] max-[339px]:[--slide:34rem] md:[--slide:36rem]"
              onPointerDown={(event) => {
                swipe.current = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
              }}
              onPointerMove={swipeSlide}
              onPointerUp={() => (swipe.current = null)}
              onPointerCancel={() => (swipe.current = null)}>
              <div className="relative min-h-(--slide) overflow-hidden bg-[#0b0b0b]">
                <SystemArtwork items={CATEGORIES} active={active} />
                <span
                  className="pointer-events-none absolute inset-0 z-[2] bg-linear-to-r from-[#0b0b0b]/90 from-30% via-[#0b0b0b]/70 via-60% to-transparent"
                  aria-hidden="true"
                />
                <div
                  key={active.name}
                  className="system-panel-content pointer-events-none relative z-10 flex min-h-(--slide) max-w-full flex-col justify-end p-5 sm:max-w-[80%] md:max-w-[72%] md:p-10">
                  <h3 className="font-display text-5xl uppercase leading-[0.9] md:text-8xl">{active.name}</h3>
                  <ul
                    className="mt-5 flex max-w-lg flex-wrap gap-x-6 md:mt-7 lg:gap-y-1"
                    aria-label={`${active.name} technologies`}>
                    {active.technologies.map((technology) => {
                      const key = Object.hasOwn(technologyKeyByName, technology) ? (technology as Technology) : null;
                      const apart = pointed?.project && !(key && used(pointed.project, key));
                      return (
                        <li
                          key={technology}
                          data-apart={apart || undefined}
                          className="relation flex min-h-11 items-center text-sm font-bold text-white md:text-base lg:min-h-8">
                          {key ? (
                            <button
                              type="button"
                              className="technology-filter pointer-events-auto min-h-11 min-w-11 text-left lg:min-h-8 lg:min-w-0"
                              aria-pressed={selected === key}
                              {...point({ technology: key })}
                              onClick={() => setSelected(selected === key ? null : key)}>
                              {technology}
                            </button>
                          ) : (
                            <span className="text-white/75">{technology}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
            <div className="flex min-h-[8.4rem] flex-wrap content-start items-center gap-x-5 gap-y-1 border-t border-rule-soft px-4 py-2 max-[374px]:min-h-[11.4rem] md:min-h-[5.4rem] lg:min-h-[8.4rem] xl:min-h-14">
              <span className="text-sm text-muted-foreground" role="status">
                {selected
                  ? selected +
                    ' in ' +
                    evidenceProjects.length +
                    (evidenceProjects.length === 1 ? ' project' : ' projects')
                  : 'Seen in'}
              </span>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                {evidenceProjects.map((project) => {
                  const technology = pointed?.technology ?? selected;
                  const lit = !!technology && used(project.slug, technology);
                  return (
                    <Link
                      key={project.slug}
                      to={`/projects/${project.slug}`}
                      data-cursor={`View ${project.title}`}
                      data-signal
                      data-signal-color={getProjectAccent(project.slug).background}
                      data-lit={lit || undefined}
                      data-apart={(technology && !lit) || undefined}
                      style={{ '--own': getProjectAccent(project.slug).background } as CSSProperties}
                      {...point({ project: project.slug })}
                      className="own-link relation group flex min-h-11 items-center gap-1.5 font-semibold">
                      <RollText text={project.title} hover />
                      <ArrowUpRight
                        className="size-3.5 transition-transform duration-200 group-hover:rotate-45"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
