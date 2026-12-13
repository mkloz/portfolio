import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import type { Project } from '@/data/projects';
import type { ProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

import { SIGNAL_COLORS } from './signal-colors';

interface ProjectJourneySectionProps {
  project: Project;
  accent: ProjectAccent;
}

export const ProjectJourneySection = ({ project, accent }: ProjectJourneySectionProps) => {
  const [expandedStep, setExpandedStep] = useState<number | null>(0);

  return (
    <section id="journey" className="border-b border-current/25 py-16 md:py-32">
      <div className="content-shell grid gap-8 px-5 md:px-8 lg:grid-cols-12 lg:gap-14 lg:px-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-24">
            <h2 className="case-study-primary-type max-w-[10ch]">How I built it.</h2>
            <p className="mt-4 max-w-sm text-lg leading-relaxed text-muted-foreground md:mt-7">
              The main choices, trade-offs, and results from each stage of the build.
            </p>
          </div>
        </div>
        <div className="border-t-2 border-current lg:col-span-8">
          {project.developmentJourney.steps.map((step, index) => {
            const isExpanded = expandedStep === index;
            const triggerId = `build-step-trigger-${index}`;
            const panelId = `build-step-panel-${index}`;

            return (
              <article key={`${step.id}-${step.title}`} className="reactive-stack-row border-b border-current/25">
                <button
                  id={triggerId}
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() => setExpandedStep((current) => (current === index ? null : index))}
                  data-cursor={isExpanded ? 'Collapse' : 'Open decision'}
                  data-signal
                  data-signal-color={SIGNAL_COLORS[index % SIGNAL_COLORS.length]}
                  className={cn(
                    'grid w-full grid-cols-[2rem_1fr_auto] items-center gap-3 px-3 py-5 text-left transition-colors duration-200 md:grid-cols-[4rem_1fr_auto] md:gap-4 md:px-5 md:py-6',
                    isExpanded ? 'bg-foreground text-background' : 'hover:bg-foreground/5 focus-visible:bg-foreground/5'
                  )}>
                  <span
                    className={cn(
                      'font-mono text-sm font-semibold transition-colors duration-200',
                      isExpanded ? 'text-background/60' : 'text-muted-foreground'
                    )}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xl font-black leading-[1] tracking-[-0.025em] md:text-3xl">
                      {step.title}
                    </span>
                    <span
                      className={cn(
                        'mt-2 block text-sm transition-colors duration-200',
                        isExpanded ? 'text-background/60' : 'text-muted-foreground'
                      )}>
                      {step.duration}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex size-11 items-center justify-center border transition-[background-color,color,transform] duration-300 motion-reduce:transition-none',
                      isExpanded
                        ? 'rotate-180 border-background bg-background text-foreground'
                        : 'border-current text-foreground'
                    )}>
                    <ChevronDown className="size-5" aria-hidden="true" />
                  </span>
                </button>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  {...(!isExpanded ? ({ inert: '' } as Record<string, string>) : {})}
                  className={cn(
                    'grid transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}>
                  <div className="overflow-hidden">
                    <div
                      className={cn(
                        'grid gap-8 px-3 pb-9 pt-7 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:ml-[4rem] md:grid-cols-2 md:gap-10 md:px-5 md:pb-12 md:pt-9',
                        isExpanded ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
                      )}>
                      <div>
                        <h3 className="border-b border-current/25 pb-3 text-xl font-black tracking-[-0.02em]">
                          What I chose
                        </h3>
                        <ul className="mt-6 space-y-6 text-base leading-relaxed text-muted-foreground">
                          {step.decisions.map((item) => (
                            <li key={item.decision} className="reactive-decision">
                              <strong className="mb-1 block text-lg leading-snug text-foreground">
                                {item.decision}
                              </strong>
                              {item.reasoning}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="border-b border-current/25 pb-3 text-xl font-black tracking-[-0.02em]">
                          What I built
                        </h3>
                        <ul className="mt-6 space-y-4 text-base leading-relaxed text-muted-foreground">
                          {step.achievements.map((achievement) => (
                            <li key={achievement} className="reactive-achievement grid grid-cols-[0.5rem_1fr] gap-3">
                              <span
                                className="mt-[0.65em] size-1.5"
                                style={{ backgroundColor: accent.background }}
                                aria-hidden="true"
                              />
                              <span>{achievement}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      {step.technologies && (
                        <p className="border-t border-current/25 pt-4 font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground md:col-span-2">
                          {step.technologies.join(' / ')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
