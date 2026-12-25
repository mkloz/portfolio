import { SectionNavigator } from '@/components/common/section-navigator';

import { Contact } from './contact';
import { Hero } from './hero';
import { Lab } from './lab';
import { Projects } from './projects';
import { Skills } from './skills';

const SECTIONS = [
  { id: 'hero', label: 'Mykhailo Kloz' },
  { id: 'projects', label: 'Projects' },
  { id: 'lab', label: 'The build' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: "Let's talk" }
];

export const HomePage = () => {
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
      <SectionNavigator items={SECTIONS} />
    </>
  );
};
