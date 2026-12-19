import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { EvidenceMagnifier } from '@/components/common/canvas-effects';
import { Link } from '@/components/common/link';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { reelHeading } from '@/data/cinematic/home-copy';
import { getResponsiveImageSrcSet, projectSummaries, type ProjectSummary } from '@/data/project-summaries';
import { useTheme } from '@/hooks/theme.store';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { getProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

const ProjectMedia = ({
  project,
  compact = false,
  enabled = true
}: {
  project: ProjectSummary;
  compact?: boolean;
  enabled?: boolean;
}) => {
  const { theme } = useTheme();
  const image = typeof project.image === 'string' ? project.image : project.image[theme];

  return (
    <div
      className={cn('project-media reactive-media relative', compact ? 'pb-0 pr-0' : 'pb-10 pr-7 md:pb-14 md:pr-12')}
      data-reactive>
      {enabled && !compact ? (
        // The magnifier can host the image inside a canvas, out of flow, so the
        // frame reserves the image's ratio and keeps a plain copy underneath.
        // If a browser's canvas capture paints nothing, the copy still shows.
        <div className="relative aspect-[16/10] overflow-hidden border border-current/30 bg-[#0b0b0b]">
          <img
            src={image}
            srcSet={getResponsiveImageSrcSet(image)}
            sizes="(max-width: 1023px) calc(100vw - 2.5rem), 44vw"
            alt=""
            aria-hidden="true"
            decoding="async"
            className="absolute inset-0 size-full object-cover object-top transition-transform duration-700 ease-out group-hover/project:scale-[1.035]"
          />
          <EvidenceMagnifier className="size-full">
            <img
              src={image}
              srcSet={getResponsiveImageSrcSet(image)}
              sizes="(max-width: 1023px) calc(100vw - 2.5rem), 44vw"
              alt={`${project.title} interface`}
              decoding="async"
              className="size-full object-cover object-top transition-transform duration-700 ease-out group-hover/project:scale-[1.035]"
            />
          </EvidenceMagnifier>
        </div>
      ) : enabled ? (
        <div className="overflow-hidden border border-current/30 bg-[#0b0b0b]">
          <img
            src={image}
            srcSet={getResponsiveImageSrcSet(image)}
            sizes="(max-width: 1023px) calc(100vw - 2.5rem), 44vw"
            alt={`${project.title} interface`}
            loading="lazy"
            decoding="async"
            className="aspect-[16/10] w-full object-cover object-top transition-transform duration-700 ease-out group-hover/project:scale-[1.035]"
          />
        </div>
      ) : (
        <div className="aspect-[16/10] overflow-hidden border border-current/30 bg-[#0b0b0b]" aria-hidden="true" />
      )}
      {!compact && project.secondaryImage && (
        <div className="absolute bottom-0 right-0 w-[38%] rotate-2 border border-current/40 bg-background p-1 transition-transform duration-500 group-hover/project:-translate-y-2 group-hover/project:rotate-0">
          <img
            src={enabled ? project.secondaryImage : undefined}
            srcSet={enabled ? getResponsiveImageSrcSet(project.secondaryImage) : undefined}
            sizes="(max-width: 767px) 36vw, 17vw"
            alt=""
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full object-cover object-top"
          />
        </div>
      )}
    </div>
  );
};

export const Projects = () => {
  const projects = projectSummaries;
  const [activeIndex, setActiveIndex] = useState(0);
  const navigate = useNavigate();
  const { schedule: previewProject, cancel: cancelProjectPreview } = useHoverIntent(setActiveIndex, 90);
  const selectAdjacentProject = (index: number, direction: number) => {
    const nextIndex = (index + direction + projects.length) % projects.length;
    setActiveIndex(nextIndex);
    const visibleTrigger = Array.from(
      document.querySelectorAll<HTMLElement>(`[data-project-index="${nextIndex}"]`)
    ).find((trigger) => trigger.offsetParent !== null);
    window.requestAnimationFrame(() => visibleTrigger?.focus());
  };

  return (
    <section id="projects" className="border-b border-current/25 py-20 md:py-40">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <h2 className="section-type mb-10 md:mb-14">{reelHeading[0]}</h2>

        <div className="border-y border-current/30 lg:hidden">
          {projects.map((project, index) => {
            const active = activeIndex === index;
            const accent = getProjectAccent(project.slug);
            const triggerId = `mobile-project-trigger-${project.slug}`;
            const panelId = `mobile-project-panel-${project.slug}`;

            return (
              <article key={project.slug} className="reactive-stack-row border-b border-current/25 last:border-b-0">
                <button
                  data-project-index={index}
                  data-signal
                  data-signal-color={accent.background}
                  id={triggerId}
                  type="button"
                  aria-expanded={active}
                  aria-controls={panelId}
                  aria-label={
                    active
                      ? `Explore this build: ${project.title} case study`
                      : `${String(index + 1).padStart(2, '0')} ${project.title}`
                  }
                  // The open row's arrow points on to the build, as the wide layout's open panel does.
                  onClick={() => (active ? navigate(`/projects/${project.slug}`) : setActiveIndex(index))}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
                      event.preventDefault();
                      selectAdjacentProject(index, 1);
                    }
                    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
                      event.preventDefault();
                      selectAdjacentProject(index, -1);
                    }
                  }}
                  className={cn(
                    'relative grid min-h-16 w-full grid-cols-[1fr_auto] items-center gap-3 px-5 text-left transition-colors duration-200',
                    active ? 'bg-foreground text-background' : 'hover:bg-foreground/5'
                  )}>
                  <span className="font-display text-2xl uppercase leading-none">{project.title}</span>
                  <span className="flex items-center gap-2">
                    <ArrowUpRight
                      className={cn(
                        'size-5 transition-transform duration-300 motion-reduce:transition-none',
                        active ? 'rotate-45' : 'rotate-0'
                      )}
                      style={{ color: accent.background }}
                      aria-hidden="true"
                    />
                  </span>
                  {active && (
                    <span
                      className="absolute bottom-0 left-0 top-0 w-1"
                      style={{ backgroundColor: accent.background }}
                      aria-hidden="true"
                    />
                  )}
                </button>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  {...(!active ? ({ inert: '' } as Record<string, string>) : {})}
                  className={cn(
                    'grid transition-[grid-template-rows] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    active ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}>
                  <div className="overflow-hidden">
                    <div
                      className={cn(
                        'relative p-5 transition-[opacity,transform] duration-300 motion-reduce:transition-none',
                        active ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
                      )}>
                      <Link
                        to={`/projects/${project.slug}`}
                        unstyled
                        tabIndex={-1}
                        aria-hidden="true"
                        data-cursor={`View ${project.title}`}
                        className="absolute inset-0 z-10 cursor-pointer"></Link>
                      <p className="text-sm text-muted-foreground">
                        {project.category}, {project.year},{' '}
                        <span className="whitespace-nowrap">{project.linesOfCode} lines of code</span>
                      </p>
                      <div className="mt-5">
                        <ProjectMedia project={project} compact enabled={active} />
                      </div>
                      <p className="mt-5 text-base font-medium leading-relaxed">{project.description}</p>
                      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-muted-foreground">
                        {project.technologies.slice(0, 5).map((technology) => (
                          <li key={technology} className="reactive-token">
                            {technology}
                          </li>
                        ))}
                      </ul>
                      <div className="relative z-20 mt-6 grid grid-cols-[1fr_auto] border-y border-current/25">
                        <Link
                          to={`/projects/${project.slug}`}
                          unstyled
                          tabIndex={active ? 0 : -1}
                          className="flex min-h-14 items-center justify-between gap-3 whitespace-nowrap pr-4 font-semibold">
                          Explore the build <ArrowUpRight className="size-4" aria-hidden="true" />
                        </Link>
                        {getPublicRepository(project) && (
                          <a
                            href={getPublicRepository(project)?.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${project.title} source code`}
                            tabIndex={active ? 0 : -1}
                            className="flex size-14 items-center justify-center border-l border-current/25">
                            <GitHubOutline className="size-5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="project-accordion hidden overflow-hidden border border-current/30 lg:flex lg:h-[38rem] lg:flex-row xl:h-[40rem]">
          {projects.map((project, index) => {
            const active = activeIndex === index;
            const accent = getProjectAccent(project.slug);

            return (
              <article
                key={project.slug}
                data-active={active}
                onMouseEnter={() => previewProject(index)}
                onMouseLeave={cancelProjectPreview}
                onFocusCapture={() => {
                  cancelProjectPreview();
                  setActiveIndex(index);
                }}
                className={cn(
                  'project-panel group/project relative flex min-w-0 flex-col overflow-hidden border-current/30 bg-background text-foreground lg:h-full lg:border-r lg:last:border-r-0',
                  index > 0 && 'border-t lg:border-t-0'
                )}>
                <button
                  data-project-index={index}
                  data-signal
                  data-signal-color={accent.background}
                  onPointerDown={cancelProjectPreview}
                  onClick={() => (active ? navigate(`/projects/${project.slug}`) : setActiveIndex(index))}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                      event.preventDefault();
                      selectAdjacentProject(index, 1);
                    }
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      selectAdjacentProject(index, -1);
                    }
                  }}
                  aria-expanded={active}
                  aria-label={
                    active
                      ? `Explore this build: ${project.title} case study`
                      : `${String(index + 1).padStart(2, '0')} ${project.title}`
                  }
                  className={cn(
                    'relative flex min-h-20 w-full items-center justify-between gap-4 overflow-hidden px-5 text-left font-semibold',
                    active
                      ? 'lg:min-h-14 lg:flex-none lg:flex-row lg:border-b lg:border-current/30 lg:py-0'
                      : 'lg:w-auto lg:min-w-24 lg:flex-1 lg:flex-col lg:items-center lg:px-4 lg:py-6'
                  )}>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute left-0 top-0 bg-current transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                      active
                        ? 'h-1 w-full'
                        : 'h-1 w-full origin-left scale-x-0 group-hover/project:scale-x-100 lg:h-full lg:w-1 lg:origin-bottom lg:scale-x-100 lg:scale-y-0 lg:group-hover/project:scale-y-100'
                    )}
                    style={{ color: accent.background }}
                  />
                  {active ? (
                    <>
                      <span className="text-lg tracking-[-0.025em]">Explore this build</span>
                      <span className="flex items-center gap-3">
                        <ArrowUpRight className="size-5" style={{ color: accent.background }} aria-hidden="true" />
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="hidden lg:block" aria-hidden="true" />
                      <span className="font-display text-4xl font-normal uppercase leading-none lg:rotate-180 lg:text-5xl lg:[writing-mode:vertical-rl]">
                        {project.title}
                      </span>
                      <ArrowUpRight
                        className="size-5 lg:rotate-45"
                        style={{ color: accent.background }}
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>

                {active && (
                  <div className="project-panel-body relative grid h-full min-w-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-6 p-5 md:p-7 xl:gap-8 xl:p-8">
                    <Link
                      to={`/projects/${project.slug}`}
                      unstyled
                      tabIndex={-1}
                      aria-hidden="true"
                      data-cursor={`View ${project.title}`}
                      className="absolute inset-0 z-10 cursor-pointer"></Link>
                    <div className="flex items-start justify-between gap-6">
                      <div>
                        <p className="text-sm text-muted-foreground">
                          {project.category}, {project.year},{' '}
                          <span className="whitespace-nowrap">{project.linesOfCode} lines of code</span>
                        </p>
                        <h3 className="mt-3 font-display text-6xl uppercase leading-[0.9] md:text-8xl">
                          {project.title}
                        </h3>
                      </div>
                    </div>

                    <div className="grid min-h-0 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(14rem,0.62fr)] lg:items-center xl:gap-8">
                      <ProjectMedia project={project} />
                      <div className="flex min-w-0 flex-col justify-center">
                        <p className="text-lg font-medium leading-relaxed">{project.description}</p>
                        <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                          {project.technologies.slice(0, 5).map((technology) => (
                            <li key={technology} className="reactive-token">
                              {technology}
                            </li>
                          ))}
                        </ul>
                        <div className="relative z-20 mt-7 flex flex-wrap items-center gap-x-4 gap-y-3">
                          <Link
                            to={`/projects/${project.slug}`}
                            unstyled
                            data-cursor="Explore build"
                            data-magnetic
                            data-signal
                            data-signal-color={accent.background}
                            className="group/cta inline-flex min-h-12 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border border-current/60 pl-5 pr-4 font-semibold leading-none transition-colors duration-200 hover:border-foreground hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background motion-reduce:transition-none">
                            Explore the build
                            <ArrowUpRight
                              className="size-4 transition-transform duration-200 group-hover/cta:rotate-45 group-focus-visible/cta:rotate-45 motion-reduce:transition-none"
                              aria-hidden="true"
                            />
                          </Link>
                          {getPublicRepository(project) && (
                            <a
                              href={getPublicRepository(project)?.link}
                              data-cursor="Source"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-12 shrink-0 items-center gap-2 whitespace-nowrap px-1 font-semibold text-foreground/80 transition-colors hover:text-foreground">
                              <GitHubOutline className="size-4" aria-hidden="true" /> Source
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

function getPublicRepository(project: ProjectSummary) {
  return project.github.find((repository) => !repository.private);
}
