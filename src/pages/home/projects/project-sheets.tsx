import { Plus } from 'lucide-react';
import { type CSSProperties, useRef } from 'react';

import { getResponsiveImageSrcSet, projectSummaries } from '@/data/project-summaries';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { arrowStep } from '@/lib/arrow-step';
import { getProjectAccent } from '@/lib/project-accent';

import { focusBeside, ownColor, PICTURE_SIZES, type ProjectListProps } from './project-list';
import { ProjectPreview } from './project-preview';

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

/**
 * The projects on a desktop: six sheets, each as wide as the open one and lying over the one before it. A closed sheet
 * shows only its left edge, and opening one slides the sheets over it aside.
 */
export const ProjectSheets = ({ activeIndex, onOpen }: ProjectListProps) => {
  const aimedIndexRef = useRef(-1);
  const { schedule: previewProject, cancel: cancelProjectPreview } = useHoverIntent(onOpen, OPEN_DELAY);

  return (
    <div className="project-accordion grid overflow-clip border border-rule">
      {projectSummaries.map((project, index) => {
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
              data-signal-color={getProjectAccent(project.slug)}
              onPointerDown={cancelProjectPreview}
              onClick={() => {
                cancelProjectPreview();
                onOpen(index);
              }}
              onKeyDown={(event) => {
                const step = arrowStep(event);
                if (!step) return;
                cancelProjectPreview();
                onOpen(focusBeside(index, step));
              }}
              aria-expanded={active}
              aria-label={project.title}
              aria-disabled={active}
              className="project-strip flex flex-col items-center justify-between gap-4 px-2 py-[2cqw] text-foreground/75 hover:text-foreground focus-visible:text-foreground focus-visible:-outline-offset-4">
              <img
                src={project.image}
                srcSet={getResponsiveImageSrcSet(project.image)}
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
  );
};
