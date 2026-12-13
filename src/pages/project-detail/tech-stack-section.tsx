import { useState } from 'react';

import { SystemCanvasEffect } from '@/components/common/canvas-effects';
import type { Project } from '@/data/projects';
import { useHoverIntent } from '@/hooks/use-hover-intent';
import { cn } from '@/lib/utils';

import { PROJECT_SYSTEM_META, type TechnologyGroup } from './technology-groups';

interface TechStackSectionProps {
  project: Project;
  /** The project's tools, grouped by the part of the product they serve. */
  technologyGroups: TechnologyGroup[];
}

export const TechStackSection = ({ project, technologyGroups }: TechStackSectionProps) => {
  const [activeTechnologyGroup, setActiveTechnologyGroup] = useState(0);
  const { schedule: previewTechnologyGroup, cancel: cancelTechnologyGroupPreview } = useHoverIntent(
    setActiveTechnologyGroup,
    70
  );
  const activeTechnologyGroupData = technologyGroups[activeTechnologyGroup] ?? technologyGroups[0];
  const activeGroup = activeTechnologyGroupData?.name ?? 'Full-Stack';
  const activeSystemMeta = PROJECT_SYSTEM_META[activeGroup];
  const activeTechnologies = activeTechnologyGroupData?.technologies ?? [];
  const activeSystemImageSrcSet = activeSystemMeta.image.endsWith('.webp')
    ? `${activeSystemMeta.image.replace(/\.webp$/, '-640.webp')} 640w, ${activeSystemMeta.image} 1200w`
    : undefined;

  const selectAdjacentTechnologyGroup = (direction: number) => {
    const nextIndex = (activeTechnologyGroup + direction + technologyGroups.length) % technologyGroups.length;
    setActiveTechnologyGroup(nextIndex);
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(`[data-project-skill-index="${nextIndex}"]`)?.focus()
    );
  };

  return (
    <section id="tech-stack" className="border-b border-current/25 py-16 md:py-28">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="mb-8 grid gap-4 border-t-2 border-current pt-5 md:mb-10 md:grid-cols-12 md:gap-5">
          <h2 className="case-study-supporting-type md:col-span-8">Tools behind the project.</h2>
          <p className="max-w-lg self-end text-lg leading-relaxed text-muted-foreground md:col-span-4">
            Pick an area to see the tools I used there.
          </p>
        </div>

        <div className="grid border-y border-current/25 lg:grid-cols-12">
          <div
            className="flex lg:col-span-4 lg:block lg:border-r lg:border-current/25"
            role="tablist"
            aria-label="Technology groups">
            {technologyGroups.map((group, index) => {
              const GroupIcon = PROJECT_SYSTEM_META[group.name].icon;
              return (
                <button
                  key={group.name}
                  data-project-skill-index={index}
                  data-signal
                  data-signal-color={PROJECT_SYSTEM_META[group.name].color}
                  type="button"
                  role="tab"
                  aria-selected={activeTechnologyGroup === index}
                  tabIndex={activeTechnologyGroup === index ? 0 : -1}
                  aria-controls="project-technology-panel"
                  onMouseEnter={() => previewTechnologyGroup(index)}
                  onMouseLeave={cancelTechnologyGroupPreview}
                  onPointerDown={cancelTechnologyGroupPreview}
                  onClick={() => setActiveTechnologyGroup(index)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                      event.preventDefault();
                      selectAdjacentTechnologyGroup(1);
                    }
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      selectAdjacentTechnologyGroup(-1);
                    }
                  }}
                  className={cn(
                    'reactive-tab flex min-h-14 min-w-0 flex-1 items-center justify-center border-r border-current/20 px-2 last:border-r-0 lg:w-full lg:justify-between lg:gap-4 lg:border-b lg:border-r-0 lg:px-5 lg:text-left lg:text-xl lg:font-black lg:tracking-[-0.025em] lg:last:border-b-0 xl:text-2xl',
                    activeTechnologyGroup === index
                      ? 'bg-foreground text-background'
                      : 'hover:bg-foreground hover:text-background'
                  )}>
                  <GroupIcon className="size-5 lg:hidden" aria-hidden="true" />
                  <span className="sr-only lg:not-sr-only">{group.name}</span>
                  <span
                    className="hidden h-1 w-9 origin-right transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:block"
                    style={{
                      backgroundColor: PROJECT_SYSTEM_META[group.name].color,
                      transform: activeTechnologyGroup === index ? 'scaleX(1)' : 'scaleX(0.111111)'
                    }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <div
            id="project-technology-panel"
            role="tabpanel"
            className="relative min-h-[23rem] overflow-hidden bg-[#080808] text-white md:min-h-[30rem] lg:col-span-8">
            <img
              key={activeSystemMeta.image}
              src={activeSystemMeta.image}
              srcSet={activeSystemImageSrcSet}
              sizes="(max-width: 1023px) 100vw, 67vw"
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"
            />
            <SystemCanvasEffect
              key={`${activeSystemMeta.image}-effect`}
              variant={activeSystemMeta.effect}
              tint={activeSystemMeta.canvasTint}
              color={activeSystemMeta.color}
              className="absolute inset-0 size-full">
              <img
                src={activeSystemMeta.image}
                srcSet={activeSystemImageSrcSet}
                sizes="(max-width: 1023px) 100vw, 67vw"
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="size-full object-cover motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"
              />
            </SystemCanvasEffect>
            <span className="pointer-events-none absolute inset-0 z-[2] bg-black/40" aria-hidden="true" />
            <div
              key={activeGroup}
              className="system-panel-content pointer-events-none relative z-10 flex min-h-[23rem] max-w-[90%] flex-col justify-end p-5 sm:max-w-[78%] md:min-h-[30rem] md:p-9 lg:max-w-[72%]">
              <h3 className="text-[clamp(2.5rem,4vw,3.75rem)] font-black leading-[0.9] tracking-[-0.03em]">
                {activeGroup}
              </h3>
              <ul
                className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:mt-7 sm:gap-x-6 sm:gap-y-3 sm:text-base md:grid-cols-3"
                aria-label={`${activeGroup} technologies used in ${project.title}`}>
                {activeTechnologies.map((technology) => (
                  <li
                    key={technology}
                    className="reactive-token flex items-center gap-3 border-b border-white/25 pb-3 font-bold">
                    <span
                      className="size-2 shrink-0"
                      style={{ backgroundColor: activeSystemMeta.color }}
                      aria-hidden="true"
                    />
                    {technology}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
