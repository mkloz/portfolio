import { useId } from 'react';

import { SiteMenu } from '@/components/common/page-header';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { RollText } from '@/components/motion/roll-text';
import { hero, reelHeading } from '@/data/cinematic/home-copy';
import { projectSummaries } from '@/data/project-summaries';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';

import { PortraitSignal } from './portrait-signal';

const years = projectSummaries.map(({ year }) => year);
const period = `${Math.min(...years)} \u2014 ${Math.max(...years)}`;

const WorkStamp = () => {
  const scrollToSection = useScrollIntoView();
  const ringId = useId();

  return (
    <button
      type="button"
      className="work-stamp"
      aria-label={`Projects, ${reelHeading[0]} ${period}`}
      onClick={() => scrollToSection('projects')}>
      <svg viewBox="0 0 160 160" className="size-full" fill="currentColor" aria-hidden="true">
        <defs>
          <path id={ringId} d="M18 80a62 62 0 1 1 124 0a62 62 0 1 1-124 0" />
        </defs>
        <g className="work-stamp-ring">
          <text fontSize="17" fontWeight="700" className="font-mono" textAnchor="middle">
            <textPath href={`#${ringId}`} startOffset="25%" textLength="161">
              {reelHeading[0].toUpperCase()}
            </textPath>{' '}
            <textPath href={`#${ringId}`} startOffset="75%" textLength="146">
              {period}
            </textPath>
          </text>
          {[12, 148].map((x) => (
            <path
              key={x}
              transform={`translate(${x} 80)`}
              d="M-7 0H7 M0-7V7 M-5-5L5 5 M-5 5L5-5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
          ))}
        </g>
      </svg>
      <ProjectArrow className="absolute inset-[20%] size-3/5" />
    </button>
  );
};

export const Hero = () => {
  const links = hero.navigation.filter(([, , scene]) => !scene);

  return (
    <section id="hero" className="section-rule">
      <div className="content-shell px-5 pt-2 md:min-h-[clamp(44rem,100svh,58rem)] md:px-8 md:pt-3 lg:px-12">
        {/* The film's role line and menu, in the place the other pages have the name and the menu. */}
        <div className="page-header flex min-h-16 items-center justify-between gap-6 border-b border-rule text-sm md:min-h-20 md:text-base">
          <span>{hero.role.replace(/\s+\/\s+/, ' / ')}</span>
          <SiteMenu className="max-md:hidden">
            <ExperienceSwitch className="inline-flex min-h-11 items-center whitespace-nowrap text-muted-foreground hover:text-foreground max-lg:hidden" />
          </SiteMenu>
        </div>

        <div className="grid lg:min-h-[calc(clamp(44rem,100svh,58rem)-5.75rem)] lg:grid-cols-12">
          <div className="flex min-w-0 flex-col py-10 lg:col-span-7 column-guide lg:py-16 lg:pr-10 xl:pr-14">
            <div className="relative my-auto w-fit max-w-full">
              <h1 aria-label={hero.name} className="hero-type interactive-type">
                <span aria-hidden="true" className="interactive-type-line block" data-ghost="Mykhailo">
                  Mykhailo
                </span>
                <span aria-hidden="true" className="interactive-type-line block" data-ghost="Kloz">
                  Kloz
                </span>
              </h1>
              <WorkStamp />
            </div>

            <nav
              aria-label="Primary navigation"
              className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-rule-soft pt-5 text-base sm:text-lg md:hidden">
              {links.map(([label, href]) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel={href.startsWith('http') ? 'noopener' : undefined}
                  data-signal
                  className="reactive-link inline-flex min-h-11 items-center">
                  <RollText text={`${label} ↗`} hover />
                </a>
              ))}
            </nav>
          </div>

          <div className="flex items-center pb-10 lg:col-span-5 lg:py-16 lg:pl-10 xl:pl-14">
            <PortraitSignal />
          </div>
        </div>
      </div>
    </section>
  );
};
