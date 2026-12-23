import { ArrowUpRight, CloudCog, Code2, Database, ServerCog, Wrench } from 'lucide-react';
import { useState } from 'react';

import { Link } from '@/components/common/link';
import { SystemArtwork } from '@/components/common/system-artwork';
import { RollText } from '@/components/motion/roll-text';
import { projectTechnologyKeys, technologyKeyByName } from '@/data/cinematic/home-skills';
import { projectSummaries } from '@/data/project-summaries';
import { SYSTEM_EFFECT_META } from '@/data/system-effects';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { cn } from '@/lib/utils';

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

export const Skills = () => {
  type Technology = keyof typeof technologyKeyByName;
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]['name']>('Frontend');
  const [selected, setSelected] = useState<Technology | null>(null);
  const selectCategory = (category: typeof activeCategory) => {
    if (category !== activeCategory) {
      setActiveCategory(category);
      setSelected(null);
    }
  };
  const { schedule: previewCategory, cancel: cancelCategoryPreview } = useHoverIntent(selectCategory, 70);
  const projects = projectSummaries;
  const active = CATEGORIES.find((category) => category.name === activeCategory) ?? CATEGORIES[0];
  const evidenceProjects = projects.filter((project) =>
    selected
      ? projectTechnologyKeys[project.slug as keyof typeof projectTechnologyKeys]
          ?.split(' ')
          .includes(technologyKeyByName[selected])
      : project.evidenceCategories.includes(activeCategory)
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

  return (
    <section id="skills" className="section-rule py-20 md:py-40">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="skills-rule pt-5 pb-10 md:pb-16">
          <h2 className="section-type">Skills</h2>
        </div>

        <div className="grid border-y border-rule-strong lg:grid-cols-12">
          <div
            className="grid grid-cols-5 lg:col-span-4 lg:block column-guide"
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
                className={cn(
                  'reactive-tab group flex min-h-14 items-center justify-center px-2 lg:grid lg:min-h-20 lg:w-full lg:grid-cols-[1fr_auto] lg:justify-stretch lg:gap-4 lg:border-b lg:border-rule-soft lg:px-5 lg:text-left lg:font-display lg:text-4xl lg:uppercase lg:leading-none lg:last:border-b-0 xl:min-h-24 xl:text-5xl',
                  activeCategory === category.name
                    ? 'bg-foreground text-background'
                    : 'hover:bg-foreground hover:text-background'
                )}>
                <category.icon className="size-5 lg:hidden" aria-hidden="true" />
                <span className="sr-only lg:not-sr-only">{category.name}</span>
                <span
                  className="hidden h-1 w-12 origin-right bg-current transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:block"
                  style={{
                    transform: activeCategory === category.name ? 'scaleX(1)' : 'scaleX(0.083333)'
                  }}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>

          <div
            id="technology-list"
            role="tabpanel"
            aria-label={active.name}
            className="grid min-h-[30rem] lg:col-span-8 lg:min-h-[36rem] lg:grid-rows-[1fr_auto]">
            <div className="relative min-h-[24rem] overflow-hidden bg-[#0b0b0b] text-white md:min-h-[36rem]">
              <SystemArtwork items={CATEGORIES} active={active} />
              <span
                className="pointer-events-none absolute inset-0 z-[2] bg-linear-to-r from-[#0b0b0b]/90 from-30% via-[#0b0b0b]/70 via-60% to-transparent"
                aria-hidden="true"
              />
              <div
                key={active.name}
                className="system-panel-content pointer-events-none relative z-10 flex min-h-[24rem] max-w-full flex-col justify-end p-5 sm:max-w-[80%] md:min-h-[36rem] md:max-w-[72%] md:p-10">
                <h3 className="font-display text-5xl uppercase leading-[0.9] md:text-8xl">{active.name}</h3>
                <ul
                  className="mt-5 flex max-w-lg flex-wrap gap-x-4 md:mt-7 lg:gap-y-1"
                  aria-label={`${active.name} technologies`}>
                  {active.technologies.map((technology) => {
                    const key = Object.hasOwn(technologyKeyByName, technology) ? (technology as Technology) : null;
                    return (
                      <li
                        key={technology}
                        className="flex min-h-11 items-center gap-2 text-sm font-bold text-white md:text-base lg:min-h-8">
                        <span
                          className="size-1.5 shrink-0"
                          style={{ backgroundColor: selected === technology ? 'white' : active.color }}
                          aria-hidden="true"
                        />
                        {key ? (
                          <button
                            type="button"
                            className="technology-filter pointer-events-auto min-h-11 min-w-11 text-left lg:min-h-8 lg:min-w-0"
                            aria-pressed={selected === key}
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
            <div className="flex min-h-14 flex-wrap items-center gap-x-5 gap-y-1 border-t border-rule-soft px-4 py-2">
              <span className="text-sm text-muted-foreground" role="status">
                {selected
                  ? selected +
                    ' in ' +
                    evidenceProjects.length +
                    (evidenceProjects.length === 1 ? ' project' : ' projects')
                  : 'Seen in'}
              </span>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                {evidenceProjects.map((project) => (
                  <Link
                    key={project.slug}
                    to={`/projects/${project.slug}`}
                    unstyled
                    data-cursor={`View ${project.title}`}
                    data-signal
                    data-signal-color={active.color}
                    className="reactive-link group flex min-h-11 items-center gap-1.5 font-semibold">
                    <RollText text={project.title} hover />
                    <ArrowUpRight
                      className="size-3.5 transition-transform duration-200 group-hover:rotate-45"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
