import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';

import { projectSummaries } from '@/data/project-summaries';
import { arrowStep } from '@/lib/arrow-step';
import { getProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

import { keepInView } from './keep-in-view';
import { focusBeside, ownColor, type ProjectListProps, projectPeriod } from './project-list';
import { ProjectPreview } from './project-preview';

/** The projects where there is one column: rows, of which one is open or none. */
export const ProjectRows = ({ activeIndex, onOpen }: ProjectListProps) => {
  const [collapsed, setCollapsed] = useState(false);
  // A project's picture is fetched as the finger comes down on its row, then kept.
  const [fetched, setFetched] = useState<ReadonlySet<number>>(() => new Set([activeIndex]));
  const fetchPicture = (index: number) => setFetched((known) => (known.has(index) ? known : new Set(known).add(index)));
  const open = (index: number) => {
    fetchPicture(index);
    setCollapsed(false);
    onOpen(index);
  };

  return (
    <div className="border-y border-rule [overflow-anchor:none]">
      {projectSummaries.map((project, index) => {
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
                data-signal-color={getProjectAccent(project.slug)}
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
                  onOpen(index);
                }}
                onKeyDown={(event) => {
                  const step = arrowStep(event);
                  if (step) open(focusBeside(index, step));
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
  );
};
