import { useState } from 'react';

import { SystemArtwork } from '@/components/common/system-artwork';
import { StepTitle } from '@/components/motion/step-title';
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

  const selectAdjacentTechnologyGroup = (direction: number) => {
    cancelTechnologyGroupPreview();
    const nextIndex = (activeTechnologyGroup + direction + technologyGroups.length) % technologyGroups.length;
    setActiveTechnologyGroup(nextIndex);
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(`[data-project-skill-index="${nextIndex}"]`)?.focus()
    );
  };

  return (
    <section id="tech-stack" className="scroll-mt-8 md:scroll-mt-0 section-rule py-16 md:py-28">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="skills-rule pt-5 pb-8 md:pb-10">
          <h2 className="case-study-supporting-type">
            <StepTitle text="Tools" />
          </h2>
        </div>

        <div className="grid border-y border-rule lg:grid-cols-12">
          <div className="flex lg:col-span-4 lg:block column-guide" role="tablist" aria-label="Technology groups">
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
                    'reactive-tab flex min-h-14 min-w-0 flex-1 items-center justify-center px-2 lg:w-full lg:justify-between lg:gap-4 lg:border-b lg:border-rule-soft lg:px-5 lg:text-left lg:text-xl lg:font-bold lg:tracking-[-0.025em] lg:last:border-b-0 xl:text-2xl',
                    activeTechnologyGroup === index
                      ? 'bg-foreground text-background'
                      : 'hover:bg-foreground hover:text-background'
                  )}>
                  <GroupIcon className="size-5 lg:hidden" aria-hidden="true" />
                  <span className="sr-only lg:not-sr-only">{group.name}</span>
                  <span
                    className="hidden h-1 w-9 origin-right transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:block"
                    style={{
                      backgroundColor: 'currentColor',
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
            className="relative min-h-[23rem] overflow-hidden bg-[#0b0b0b] text-white md:min-h-[30rem] lg:col-span-8">
            <SystemArtwork
              items={technologyGroups.map(({ name }) => PROJECT_SYSTEM_META[name])}
              active={activeSystemMeta}
            />
            <span className="pointer-events-none absolute inset-0 z-[2] bg-black/40" aria-hidden="true" />
            <div
              key={activeGroup}
              className="system-panel-content pointer-events-none relative z-10 flex min-h-[23rem] max-w-[90%] flex-col justify-end p-5 sm:max-w-[78%] md:min-h-[30rem] md:p-9 lg:max-w-[72%]">
              <h3 className="font-display text-[clamp(3rem,5vw,5rem)] uppercase leading-[0.9]">{activeGroup}</h3>
              <ul
                className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:mt-7 sm:gap-x-6 sm:gap-y-3 sm:text-base md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3"
                aria-label={`${activeGroup} technologies used in ${project.title}`}>
                {activeTechnologies.map((technology) => (
                  <li key={technology} className="reactive-token pb-3 font-semibold">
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
