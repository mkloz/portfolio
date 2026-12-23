import { Minus, Plus } from 'lucide-react';
import { useRef, useState } from 'react';

import { EvidenceMagnifier } from '@/components/common/canvas-effects';
import { Link } from '@/components/common/link';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { reelHeading } from '@/data/cinematic/home-copy';
import { projectRows, projectSlugs } from '@/data/cinematic/home-reel';
import { getResponsiveImageSrcSet, projectSummaries, type ProjectSummary } from '@/data/project-summaries';
import { useTheme } from '@/hooks/theme.store';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { lastProjectIndex } from '@/lib/last-project';
import { getProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

const projectPeriod = (project: ProjectSummary) => {
  const index = projectSlugs.findIndex((slug) => slug === project.slug);
  return projectRows[index]?.[1] ?? project.year;
};

const ProjectMedia = ({ project, compact, active }: { project: ProjectSummary; compact: boolean; active: boolean }) => {
  const { theme } = useTheme();
  const image = typeof project.image === 'string' ? project.image : project.image[theme];
  const [failedImage, setFailedImage] = useState<string>();
  const src = image === failedImage ? project.secondaryImage : image;
  const imageProps = {
    src,
    srcSet: src && getResponsiveImageSrcSet(src),
    sizes: '(max-width: 1023px) calc(100vw - 2.5rem), (max-width: 1440px) calc(66vw - 7rem), 52rem',
    className:
      'size-full object-cover object-top motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:group-hover/preview:scale-[1.018]'
  };

  return (
    <div
      className="project-media reactive-media relative aspect-[1.9/1] overflow-hidden border-y border-rule bg-[#0b0b0b] sm:aspect-[2/1] lg:border"
      data-reactive>
      {active &&
        src &&
        (compact ? (
          <img
            {...imageProps}
            alt={`${project.title} interface`}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(image)}
          />
        ) : (
          <>
            {/* Native canvas capture can paint a blank frame. Keep the same crop underneath. */}
            <img {...imageProps} className={cn(imageProps.className, 'absolute inset-0')} alt="" decoding="async" />
            <EvidenceMagnifier className="size-full">
              <img
                {...imageProps}
                alt={`${project.title} interface`}
                decoding="async"
                onError={() => setFailedImage(image)}
              />
            </EvidenceMagnifier>
          </>
        ))}
    </div>
  );
};

const ProjectPreview = ({
  project,
  compact = false,
  active = true
}: {
  project: ProjectSummary;
  compact?: boolean;
  active?: boolean;
}) => {
  const repository = getPublicRepository(project);
  const accent = getProjectAccent(project.slug);

  return (
    <div className={cn('relative', !compact && 'project-panel-body flex-1')}>
      <div className="group/preview lg:p-[2cqw]">
        {!compact && (
          <div className={cn('mb-[1.8cqw] flex min-h-12 items-center justify-between gap-4', repository && 'pr-16')}>
            <h3 className="text-[clamp(1.875rem,2.9cqw,2.5rem)] font-semibold leading-none tracking-[-0.035em]">
              {project.title}
            </h3>
            <p className="shrink-0 text-right text-sm leading-snug">
              {project.category}
              <span className="mt-1 block tabular-nums text-muted-foreground">{projectPeriod(project)}</span>
            </p>
          </div>
        )}
        {/* Keep pointer events on the magnifier and a single tab stop on the named link below. */}
        <Link
          to={`/projects/${project.slug}`}
          unstyled
          aria-hidden="true"
          tabIndex={-1}
          data-cursor={`View ${project.title}`}
          className="relative z-10 block">
          <ProjectMedia project={project} compact={compact} active={active} />
        </Link>
        <div className="grid items-center gap-3 px-4 pb-4 pt-5 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-6 sm:py-6 lg:items-center lg:gap-[2cqw] lg:px-0 lg:pb-0 lg:pt-[1.8cqw]">
          <div>
            <p className="max-w-[42ch] text-pretty text-base font-medium leading-snug lg:min-h-[2lh] lg:text-[clamp(1rem,1.52cqw,1.25rem)]">
              {project.cardSummary}
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground max-[380px]:gap-x-2 max-[380px]:text-xs">
              {project.technologies.slice(0, 4).map((technology) => (
                <li key={technology} className="whitespace-nowrap">
                  {technology}
                </li>
              ))}
            </ul>
          </div>
          <Link
            to={`/projects/${project.slug}`}
            unstyled
            tabIndex={active ? 0 : -1}
            aria-label={`View case study for ${project.title}`}
            data-cursor={`View ${project.title}`}
            className={cn(
              'flex min-h-12 items-center gap-3 whitespace-nowrap font-semibold after:absolute after:inset-0',
              compact && repository && 'sm:mr-14'
            )}>
            View case study
            <ProjectArrow className="size-11" />
          </Link>
        </div>
      </div>
      {repository && (
        <a
          href={repository.link}
          data-cursor="Source"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${project.title} source code`}
          tabIndex={active ? 0 : -1}
          className="absolute bottom-4 right-3 grid size-12 place-items-center text-muted-foreground hover:text-foreground sm:bottom-6 lg:bottom-auto lg:right-[2cqw] lg:top-[2cqw] lg:border-l lg:border-rule lg:pl-3">
          <GitHubOutline className="size-5" aria-hidden="true" />
        </a>
      )}
      {!compact && (
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-80"
          style={{ backgroundColor: accent.background }}
          aria-hidden="true"
        />
      )}
    </div>
  );
};

export const Projects = () => {
  const projects = projectSummaries;
  const [activeIndex, setActiveIndex] = useState(() => lastProjectIndex(projectSlugs));
  const [collapsed, setCollapsed] = useState(false);
  const aimedIndexRef = useRef(-1);
  const { schedule: previewProject, cancel: cancelProjectPreview } = useHoverIntent(setActiveIndex, 240);
  const selectAdjacentProject = (index: number, direction: number) => {
    const nextIndex = (index + direction + projects.length) % projects.length;
    cancelProjectPreview();
    setCollapsed(false);
    setActiveIndex(nextIndex);
    const visibleTrigger = Array.from(
      document.querySelectorAll<HTMLElement>(`[data-project-index="${nextIndex}"]`)
    ).find((trigger) => trigger.offsetParent !== null);
    window.requestAnimationFrame(() => visibleTrigger?.focus());
  };

  return (
    <section id="projects" className="section-rule py-14 md:py-24">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="mb-6 flex items-end justify-between gap-3 md:mb-10">
          <h2 className="section-type max-sm:text-[11vw]!">{reelHeading[0]}</h2>
          <span className="shrink-0 pb-1 font-mono text-xs text-muted-foreground md:text-lg">
            {String(activeIndex + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}
          </span>
        </div>

        <div className="border-y border-rule lg:hidden">
          {projects.map((project, index) => {
            const active = !collapsed && activeIndex === index;
            const accent = getProjectAccent(project.slug);
            const triggerId = `mobile-project-trigger-${project.slug}`;
            const panelId = `mobile-project-panel-${project.slug}`;

            return (
              <article key={project.slug} className="reactive-stack-row border-b border-rule-soft last:border-b-0">
                <div className="relative">
                  <button
                    aria-describedby={`${triggerId}-period`}
                    data-project-index={index}
                    data-signal
                    data-signal-color={accent.background}
                    id={triggerId}
                    type="button"
                    aria-expanded={active}
                    aria-controls={panelId}
                    aria-label={project.title}
                    onClick={() => {
                      setCollapsed(active);
                      setActiveIndex(index);
                    }}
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
                      'relative grid min-h-16 w-full grid-cols-[1fr_auto] items-center gap-3 px-4 text-left transition-colors duration-200 focus-visible:-outline-offset-4',
                      active ? 'bg-foreground text-background' : 'hover:bg-foreground/5'
                    )}>
                    <span className="text-xl font-semibold leading-none tracking-tight">{project.title}</span>
                    {active ? <Minus size={19} aria-hidden /> : <Plus size={19} aria-hidden />}
                    {active && (
                      <span
                        className="absolute bottom-0 left-0 top-0 w-0.5"
                        style={{ backgroundColor: accent.background }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  <span
                    id={`${triggerId}-period`}
                    className={cn(
                      'pointer-events-none absolute right-13 top-1/2 -translate-y-1/2 text-sm tabular-nums',
                      active ? 'text-background/75' : 'text-muted-foreground'
                    )}>
                    {projectPeriod(project)}
                  </span>
                </div>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  inert={!active}
                  className={cn(
                    'grid transition-[grid-template-rows] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    active ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}>
                  <div className="overflow-hidden">
                    <div
                      className={cn(
                        'relative transition-[opacity,transform] duration-300 motion-reduce:transition-none',
                        active ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
                      )}>
                      <ProjectPreview project={project} compact active={active} />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="project-accordion hidden overflow-hidden border border-rule lg:flex">
          {projects.map((project, index) => {
            const active = activeIndex === index;
            const accent = getProjectAccent(project.slug);

            return (
              <article
                key={project.slug}
                data-active={active}
                // A panel that arrives under a resting mouse stays closed; only moving over it opens it.
                onMouseMove={() => {
                  if (active || aimedIndexRef.current === index) return;
                  if (document.querySelector('.project-panel :focus-visible')) return;
                  aimedIndexRef.current = index;
                  previewProject(index);
                }}
                onMouseLeave={() => {
                  aimedIndexRef.current = -1;
                  cancelProjectPreview();
                }}
                onFocusCapture={cancelProjectPreview}
                className={cn(
                  'project-panel group/project relative flex min-w-0 flex-col overflow-hidden border-rule-soft bg-background text-foreground lg:border-r lg:last:border-r-0',
                  index > 0 && 'border-t lg:border-t-0'
                )}>
                <button
                  data-project-index={index}
                  data-signal
                  data-signal-color={accent.background}
                  onPointerDown={cancelProjectPreview}
                  onClick={() => {
                    cancelProjectPreview();
                    setCollapsed(false);
                    setActiveIndex(index);
                  }}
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
                  aria-label={project.title}
                  aria-disabled={active}
                  className={cn(
                    active
                      ? 'sr-only'
                      : 'relative flex min-w-0 flex-1 flex-col items-center justify-between gap-4 overflow-hidden px-2 py-[2cqw] text-foreground/75 hover:text-foreground focus-visible:-outline-offset-4 focus-visible:text-foreground'
                  )}>
                  {active ? (
                    project.title
                  ) : (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-px origin-bottom scale-y-0 transition-transform duration-300 group-hover/project:scale-y-100 motion-reduce:transition-none"
                        style={{ backgroundColor: accent.background }}
                      />
                      <span aria-hidden="true" className="h-4" />
                      <span className="rotate-180 text-[clamp(1.25rem,1.8vw,1.625rem)] font-semibold leading-none tracking-tight [writing-mode:vertical-rl]">
                        {project.title}
                      </span>
                      <Plus className="size-5" aria-hidden="true" />
                    </>
                  )}
                </button>

                {active ? (
                  <ProjectPreview project={project} />
                ) : (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[2cqw] text-center font-mono text-xs text-muted-foreground">
                    {String(index + 1).padStart(2, '0')}
                  </span>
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
