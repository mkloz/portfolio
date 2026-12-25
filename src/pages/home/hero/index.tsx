import { SiteMenu } from '@/components/common/page-header';
import { RollText } from '@/components/motion/roll-text';
import { hero } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';

import { PortraitSignal } from './portrait-signal';
import { WorkStamp } from './work-stamp';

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
          <div className="column-guide flex min-w-0 flex-col py-10 lg:col-span-7 lg:py-16 lg:pr-10 xl:pr-14">
            <div className="relative my-auto w-fit max-w-full">
              <h1 aria-label={hero.name} className="hero-type">
                <span aria-hidden="true" className="block w-fit">
                  Mykhailo
                </span>
                <span aria-hidden="true" className="block w-fit">
                  Kloz
                </span>
              </h1>
              <WorkStamp />
            </div>

            <nav
              aria-label="Primary navigation"
              data-links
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
