import { SectionNavigator } from '@/components/common/section-navigator';
import { useRouteScroll } from '@/hooks/use-route-scroll';

import { Contact } from './contact';
import { Hero } from './hero';
import { Lab } from './lab';
import { Projects } from './projects';
import { Skills } from './skills';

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
        <Projects />
        <Lab />
        <Skills />
        <Contact />
      </main>
      <SectionNavigator
        items={[
          { id: 'hero', label: 'Mykhailo Kloz', color: '#f2f2f2' },
          { id: 'projects', label: 'Projects', color: '#f2f2f2' },
          { id: 'lab', label: 'The build', color: '#f2f2f2' },
          { id: 'skills', label: 'Skills', color: '#f2f2f2' },
          { id: 'contact', label: "Let's talk", color: '#f2f2f2' }
        ]}
      />
    </>
  );
};
