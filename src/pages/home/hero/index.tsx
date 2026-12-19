import { ArrowDownRight } from 'lucide-react';

import { RollText } from '@/components/motion/roll-text';
import { hero } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';

import { PortraitSignal } from './portrait-signal';

export const Hero = () => {
  const scrollToSection = useScrollIntoView();
  const links = hero.navigation.filter(([, , scene]) => !scene);

  return (
    <section id="hero" className="border-b border-current/25">
      <div className="content-shell px-5 pt-16 md:min-h-[clamp(44rem,100svh,58rem)] md:px-8 lg:px-12">
        {/* The motion version's role line. */}
        <div className="flex min-h-14 items-center justify-between gap-6 border-b border-current/25 text-sm">
          <span>{hero.role.replace(/\s+\/\s+/, ' / ')}</span>
          <ExperienceSwitch className="mr-14 inline-flex min-h-11 items-center whitespace-nowrap text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" />
        </div>

        <div className="grid lg:min-h-[calc(clamp(44rem,100svh,58rem)-7.5rem)] lg:grid-cols-12">
          <div className="flex min-w-0 flex-col py-10 lg:col-span-7 lg:border-r lg:border-current/25 lg:py-16 lg:pr-10 xl:pr-14">
            <div className="my-auto">
              <h1 aria-label={hero.name} className="hero-type interactive-type">
                <span aria-hidden="true" className="interactive-type-line block" data-ghost="Mykhailo">
                  Mykhailo
                </span>
                <span aria-hidden="true" className="interactive-type-line block" data-ghost="Kloz">
                  Kloz
                </span>
              </h1>
            </div>

            <div className="mt-10 grid gap-6 border-t border-current/25 pt-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end lg:mt-16 lg:gap-8 lg:pt-6">
              <nav aria-label="Primary navigation" className="flex flex-wrap gap-x-7 gap-y-1 text-lg md:text-xl">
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
              <button
                onClick={() => scrollToSection('projects')}
                data-cursor="See work"
                data-magnetic
                data-signal
                className="group/work hidden min-h-14 shrink-0 items-center gap-3 whitespace-nowrap text-lg font-medium sm:flex sm:justify-self-end">
                <RollText text="Selected work" hover />
                <span className="flex size-11 items-center justify-center rounded-full bg-foreground text-background transition-transform duration-300 group-hover/work:rotate-45 group-focus-visible/work:rotate-45 motion-reduce:transition-none">
                  <ArrowDownRight aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center pb-10 lg:col-span-5 lg:py-16 lg:pl-10 xl:pl-14">
            <PortraitSignal />
          </div>
        </div>
      </div>
    </section>
  );
};
