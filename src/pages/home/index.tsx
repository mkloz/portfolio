import { useRouteScroll } from '@/hooks/use-route-scroll';

import { Build } from './build';
import { Contact } from './contact';
import { Hero } from './hero';
import { Projects } from './projects';
import { Skills } from './skills';

// The motion version's order: who, the build, the projects, the skills, then how to reach me.
export const HomePage = () => {
  useRouteScroll('home');

  return (
    <>
      <a
        href="#projects"
        className="fixed left-4 top-4 z-[100] -translate-y-24 bg-primary px-4 py-3 text-primary-foreground focus:translate-y-0">
        Skip to selected work
      </a>
      <main>
        <Hero />
        <Build />
        <Projects />
        <Skills />
      </main>
      <Contact />
    </>
  );
};
