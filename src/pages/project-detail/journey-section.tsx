import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { StepTitle } from '@/components/motion/step-title';
import type { Project } from '@/data/projects';
import { cn } from '@/lib/utils';

import { SIGNAL_COLORS } from './signal-colors';

interface ProjectJourneySectionProps {
  project: Project;
}

export const ProjectJourneySection = ({ project }: ProjectJourneySectionProps) => {
  const [expandedSteps, setExpandedSteps] = useState([0]);

  return (
    <section id="journey" className="scroll-mt-8 md:scroll-mt-0 section-rule py-16 md:py-32">
      <div className="content-shell grid gap-8 px-5 md:px-8 lg:grid-cols-12 lg:gap-14 lg:px-12">
        <h2 className="case-study-primary-type lg:sticky lg:top-12 lg:col-span-4 lg:self-start">
          <StepTitle text="How I built it" />
        </h2>
        <div className="flex flex-col gap-3.5 simple:heading-rule simple:gap-0 lg:col-span-8">
          {project.developmentJourney.map((step, index) => {
            const isExpanded = expandedSteps.includes(index);
            const triggerId = `build-step-trigger-${index}`;
            const panelId = `build-step-panel-${index}`;

            return (
              <article
                key={`${step.id}-${step.title}`}
                className="reactive-stack-row simple:border-b simple:border-rule-soft">
                <button
                  id={triggerId}
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() =>
                    setExpandedSteps((current) =>
                      current.includes(index) ? current.filter((i) => i !== index) : [...current, index]
                    )
                  }
                  data-signal
                  data-signal-color={SIGNAL_COLORS[index % SIGNAL_COLORS.length]}
                  data-on={isExpanded}
                  className="key grid w-full grid-cols-[1fr_auto] items-center gap-4 px-4 py-4 text-left md:px-6 md:py-5">
                  <span className="min-w-0">
                    <span className="block text-xl font-bold leading-[1] tracking-[-0.025em] md:text-3xl">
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
                      'flex size-11 items-center justify-center transition-transform duration-300 motion-reduce:transition-none',
                      isExpanded && 'rotate-180 simple:bg-background simple:text-foreground'
                    )}>
                    <ChevronDown className="size-5" aria-hidden="true" />
                  </span>
                </button>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  inert={!isExpanded}
                  className={cn(
                    'grid transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}>
                  <div className="step-drawer">
                    <div
                      className={cn(
                        'grid gap-8 px-4 pb-9 pt-9 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:grid-cols-2 md:gap-10 md:px-6 md:pb-12 md:pt-11',
                        isExpanded ? 'opacity-100' : 'opacity-0'
                      )}>
                      <div>
                        <h3 className="border-b border-rule-soft pb-3 text-xl font-bold tracking-[-0.02em]">
                          What I chose
                        </h3>
                        <ul className="mt-6 space-y-6 text-base leading-relaxed text-muted-foreground">
                          {step.decisions.map((item) => (
                            <li key={item.decision}>
                              <strong className="mb-1 block text-lg leading-snug text-foreground">
                                {item.decision}
                              </strong>
                              {item.reasoning}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="border-b border-rule-soft pb-3 text-xl font-bold tracking-[-0.02em]">
                          What I built
                        </h3>
                        <ul className="mt-6 space-y-4 text-base leading-relaxed text-muted-foreground">
                          {step.achievements.map((achievement) => (
                            <li key={achievement}>{achievement}</li>
                          ))}
                        </ul>
                      </div>
                      <p className="border-t border-rule-soft pt-4 text-sm text-muted-foreground md:col-span-2">
                        {step.technologies.join(', ')}
                      </p>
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
