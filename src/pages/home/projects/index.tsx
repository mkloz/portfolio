import { Minus, Plus } from 'lucide-react';
import { type CSSProperties, useRef, useState } from 'react';

import { EvidenceMagnifier } from '@/components/common/canvas-effects';
import { Link } from '@/components/common/link';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { reelHeading } from '@/data/cinematic/home-copy';
import { projectRows, projectSlugs } from '@/data/cinematic/home-reel';
import {
  getProjectCover,
  getResponsiveImageSrcSet,
  projectSummaries,
  type ProjectSummary
} from '@/data/project-summaries';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { lastProjectIndex } from '@/lib/last-project';
import { getProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

import { keepInView } from './keep-in-view';

/** Long enough for a closed panel's glimpse to be seen before it opens under a resting pointer. */
const OPEN_DELAY = 320;

// Where in its picture a closed panel looks, from the left edge to the right: at the colours, away from the words.
const GLIMPSE: Record<string, string> = {
  findafew: '71%',
  uevent: '13%',
  webster: '39%',
  chronos: '100%',
  usof: '32%',
  citywheels: '61%'
};

const PICTURE_SIZES = '(max-width: 1023px) calc(100vw - 2.5rem), (max-width: 1440px) calc(66vw - 7rem), 52rem';

const projectPeriod = (project: ProjectSummary) => {
  const index = projectSlugs.findIndex((slug) => slug === project.slug);
  return projectRows[index]?.[1] ?? project.year;
};

const ownColor = (project: ProjectSummary) => ({ '--own': getProjectAccent(project.slug).background }) as CSSProperties;

interface PreviewProps {
  project: ProjectSummary;
  /** In a phone's row, which has the title already. */
  compact?: boolean;
  active: boolean;
  /** Whether to fetch the picture yet. */
  wanted?: boolean;
}

const ProjectMedia = ({ project, compact, active, wanted }: PreviewProps) => {
  const image = getProjectCover(project);
  const [failedImage, setFailedImage] = useState<string>();
  // The lens loads when a mouse first comes to the picture, not with the page.
  const [approached, setApproached] = useState(false);
  if (approached && !active) setApproached(false);
  const src = image === failedImage ? project.secondaryImage : image;
  const picture = wanted && src && (
    <img
      src={src}
      srcSet={getResponsiveImageSrcSet(src)}
      sizes={PICTURE_SIZES}
      alt={`${project.title} interface`}
      loading={compact ? 'eager' : 'lazy'}
      decoding="async"
      className="size-full object-cover object-top"
      onError={() => setFailedImage(image)}
    />
  );

  return (
    <div
      className="project-media reactive-media relative aspect-[1.9/1] overflow-hidden border-y border-rule bg-[#0b0b0b] sm:aspect-[2/1] lg:border"
      data-reactive
      onPointerMove={(event) => {
        if (active && event.pointerType === 'mouse') setApproached(true);
      }}>
      {picture}
      {/* The lens draws a copy of the picture; the picture itself stays underneath. */}
      {!compact && active && approached && picture && (
        <EvidenceMagnifier className="absolute! inset-0 size-full" color={getProjectAccent(project.slug).background}>
          {picture}
        </EvidenceMagnifier>
      )}
    </div>
  );
};

const ProjectPreview = ({ project, compact = false, active, wanted = true }: PreviewProps) => {
  const repository = getPublicRepository(project);

  return (
    <div className="project-preview relative">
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
          aria-hidden="true"
          tabIndex={-1}
          data-cursor={`View ${project.title}`}
          className="relative z-10 block">
          <ProjectMedia project={project} compact={compact} active={active} wanted={wanted} />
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
            tabIndex={active ? 0 : -1}
            aria-label={`View project, ${project.title}`}
            data-cursor={`View ${project.title}`}
            className={cn(
              'project-open flex min-h-12 items-center gap-3 whitespace-nowrap font-semibold after:absolute after:inset-0',
              compact && repository && 'sm:mr-14'
            )}>
            View project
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
    </div>
  );
};

export const Projects = () => {
  const projects = projectSummaries;
  const [activeIndex, setActiveIndex] = useState(() => lastProjectIndex(projectSlugs));
  const [collapsed, setCollapsed] = useState(false);
  // On a phone a project's picture is fetched as the finger comes down on its row, then kept.
  const [fetched, setFetched] = useState<ReadonlySet<number>>(() => new Set([activeIndex]));
  const aimedIndexRef = useRef(-1);
  const { schedule: previewProject, cancel: cancelProjectPreview } = useHoverIntent(setActiveIndex, OPEN_DELAY);
  const fetchPicture = (index: number) => setFetched((known) => (known.has(index) ? known : new Set(known).add(index)));
  const selectAdjacentProject = (index: number, direction: number) => {
    const nextIndex = (index + direction + projects.length) % projects.length;
    cancelProjectPreview();
    setCollapsed(false);
    fetchPicture(nextIndex);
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

        <div className="border-y border-rule [overflow-anchor:none] lg:hidden">
          {projects.map((project, index) => {
            const active = !collapsed && activeIndex === index;
            const triggerId = `mobile-project-trigger-${project.slug}`;
            const panelId = `mobile-project-panel-${project.slug}`;

            return (
              <article
                key={project.slug}
                data-active={active}
                style={ownColor(project)}
                className="relative border-b border-rule-soft last:border-b-0">
                <div className="relative">
                  <button
                    aria-describedby={`${triggerId}-period`}
                    data-project-index={index}
                    data-signal
                    data-signal-color={getProjectAccent(project.slug).background}
                    id={triggerId}
                    type="button"
                    aria-expanded={active}
                    aria-controls={panelId}
                    aria-label={project.title}
                    onPointerDown={() => fetchPicture(index)}
                    onClick={(event) => {
                      if (!active) keepInView(event.currentTarget);
                      fetchPicture(index);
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
                    data-on={active}
                    className="key grid min-h-16 w-full grid-cols-[1fr_auto] items-center gap-3 px-4 text-left focus-visible:-outline-offset-4">
                    <span className="text-xl font-semibold leading-none tracking-tight">{project.title}</span>
                    {active ? <Minus size={19} aria-hidden /> : <Plus size={19} aria-hidden />}
                    {active && <span className="absolute inset-y-0 left-0 w-0.5 bg-(--own)" aria-hidden="true" />}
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
                    <ProjectPreview project={project} compact active={active} wanted={fetched.has(index)} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Six sheets, each as wide as the open one and lying over the one before it: a closed sheet shows only its
            left edge, and opening one slides the sheets over it aside. */}
        <div className="project-accordion hidden overflow-clip border border-rule lg:grid">
          {projects.map((project, index) => {
            const active = activeIndex === index;

            return (
              <article
                key={project.slug}
                data-active={active}
                style={
                  {
                    ...ownColor(project),
                    '--at': index <= activeIndex ? index : index + 9,
                    '--lag': Math.abs(index - activeIndex),
                    '--glimpse': GLIMPSE[project.slug]
                  } as CSSProperties
                }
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
                className="project-panel text-foreground">
                <div className="project-panel-body" inert={!active}>
                  <ProjectPreview project={project} active={active} />
                </div>
                <button
                  type="button"
                  data-project-index={index}
                  data-signal
                  data-signal-color={getProjectAccent(project.slug).background}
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
                  className="project-strip flex flex-col items-center justify-between gap-4 px-2 py-[2cqw] text-foreground/75 hover:text-foreground focus-visible:text-foreground focus-visible:-outline-offset-4">
                  <img
                    src={getProjectCover(project)}
                    srcSet={getResponsiveImageSrcSet(getProjectCover(project))}
                    sizes={PICTURE_SIZES}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="project-glimpse"
                  />
                  {/* Drawn, so the button's text is its name alone. */}
                  <span
                    aria-hidden="true"
                    data-piece={String(index + 1).padStart(2, '0')}
                    className="relative font-mono text-xs text-muted-foreground"
                  />
                  <span
                    aria-hidden="true"
                    className="project-strip-name relative rotate-180 text-[clamp(1.25rem,1.8vw,1.625rem)] font-semibold leading-none tracking-tight [writing-mode:vertical-rl]">
                    {project.title}
                  </span>
                  <Plus className="relative size-5" aria-hidden="true" />
                </button>
                <span className="project-edge" aria-hidden="true" />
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
