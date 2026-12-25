import { type PointerEvent, useState } from 'react';

import { Link } from '@/components/common/link';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { getResponsiveImageSrcSet, type ProjectSummary } from '@/data/project-summaries';
import { reducedMotion } from '@/lib/media';
import { getProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

import { Lens } from './lens';
import { PICTURE_SIZES, projectPeriod } from './project-list';

const getPublicRepository = ({ github }: ProjectSummary) => github.find((repository) => !repository.private);

interface PreviewProps {
  project: ProjectSummary;
  /** In a phone's row, which has the title already. */
  compact?: boolean;
  active: boolean;
  /** Whether to fetch the picture yet. */
  wanted?: boolean;
}

/** The picture grows a little under a mouse, from the point it is at. */
const growFromPointer = ({ currentTarget, pointerType, clientX, clientY }: PointerEvent<HTMLElement>) => {
  if (pointerType !== 'mouse' || reducedMotion()) return;
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  currentTarget.style.setProperty('--hover-x', `${((clientX - left) / width) * 100}%`);
  currentTarget.style.setProperty('--hover-y', `${((clientY - top) / height) * 100}%`);
};

const ProjectMedia = ({ project, compact, active, wanted }: PreviewProps) => {
  const { image } = project;
  const [failedImage, setFailedImage] = useState<string>();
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
      onPointerMove={growFromPointer}>
      {picture}
      {!compact && active && <Lens color={getProjectAccent(project.slug)} />}
    </div>
  );
};

export const ProjectPreview = ({ project, compact = false, active, wanted = true }: PreviewProps) => {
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
