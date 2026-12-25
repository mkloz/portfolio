import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { SystemArtwork } from '@/components/common/system-artwork';
import { StepTitle } from '@/components/motion/step-title';
import type { Project } from '@/data/projects';
import { useHoverIntent } from '@/hooks/use-hover-intent';

import { ProjectSignalRail } from './signal-rail';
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

  /** The tool just picked from the rail, which shows itself in the list once. */
  const list = useRef<HTMLUListElement>(null);
  const [picked, setPicked] = useState<{ tool: string } | null>(null);
  useLayoutEffect(() => {
    if (!picked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const item = Array.from(list.current?.children ?? []).find(({ textContent }) => textContent === picked.tool);
    item?.animate([{ color: 'var(--project)' }, { color: 'var(--project)', offset: 0.45 }, { color: 'inherit' }], {
      duration: 1400,
      easing: 'ease-out'
    });
  }, [picked]);

  const railItems = useMemo(
    () => technologyGroups.flatMap(({ name, technologies }) => technologies.map((label) => ({ label, group: name }))),
    [technologyGroups]
  );

  const selectAdjacentTechnologyGroup = (direction: number) => {
    cancelTechnologyGroupPreview();
    const nextIndex = (activeTechnologyGroup + direction + technologyGroups.length) % technologyGroups.length;
    setActiveTechnologyGroup(nextIndex);
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(`[data-project-skill-index="${nextIndex}"]`)?.focus()
    );
  };

  return (
    <>
      <section id="tech-stack" className="scroll-mt-8 md:scroll-mt-0 section-rule py-16 md:py-28">
        <div className="content-shell px-5 md:px-8 lg:px-12">
          <div className="pb-8 simple:skills-rule simple:pt-5 md:pb-12 simple:md:pb-10">
            <h2 className="case-study-primary-type simple:md:text-[clamp(2.5rem,3.5vw,3.75rem)]">
              <StepTitle text="Tools" />
            </h2>
          </div>

          <div className="grid gap-5 simple:gap-0 simple:border-y simple:border-rule lg:grid-cols-12 lg:gap-8">
            <div
              className="flex gap-2 simple:column-guide simple:gap-0 lg:col-span-4 lg:flex-col lg:gap-3.5"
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
                    data-on={activeTechnologyGroup === index}
                    className="key flex min-h-14 min-w-0 flex-1 items-center justify-center px-2 md:font-bold md:tracking-[-0.025em] lg:w-full lg:justify-start lg:px-6 lg:text-left lg:text-xl simple:lg:flex-none simple:lg:justify-between simple:lg:border-b simple:lg:border-rule-soft simple:lg:px-5 simple:lg:last:border-b-0 xl:text-2xl">
                    <GroupIcon className="size-5 md:hidden" aria-hidden="true" />
                    <span className="sr-only md:not-sr-only">{group.name}</span>
                    <span className="row-mark" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div id="project-technology-panel" role="tabpanel" className="board lg:col-span-8">
              <div className="board-inside min-h-[23rem] text-white md:min-h-[30rem]">
                <SystemArtwork
                  items={technologyGroups.map(({ name }) => PROJECT_SYSTEM_META[name])}
                  active={activeSystemMeta}
                />
                <span className="tools-shade pointer-events-none absolute inset-0 z-[2]" aria-hidden="true" />
                <div
                  key={activeGroup}
                  className="system-panel-content pointer-events-none relative z-10 flex min-h-[23rem] max-w-[90%] flex-col justify-end p-5 sm:max-w-[78%] md:min-h-[30rem] md:p-9 lg:max-w-[72%]">
                  <h3 className="font-display text-[clamp(3rem,5vw,5rem)] uppercase leading-[0.9]">{activeGroup}</h3>
                  <ul
                    ref={list}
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
        </div>
      </section>
      <ProjectSignalRail
        items={railItems}
        label={`${project.title} technology stack`}
        lit={activeGroup}
        onPick={(tool, group) => {
          cancelTechnologyGroupPreview();
          setActiveTechnologyGroup(technologyGroups.findIndex(({ name }) => name === group));
          setPicked({ tool });
        }}
        reverse
        duration={58}
      />
    </>
  );
};
