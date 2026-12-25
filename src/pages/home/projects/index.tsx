import { useState } from 'react';

import { reelHeading } from '@/data/cinematic/home-copy';
import { projectSlugs } from '@/data/cinematic/home-reel';
import { projectSummaries } from '@/data/project-summaries';
import { useMedia } from '@/hooks/use-media';
import { lastProjectIndex } from '@/lib/last-project';

import { ProjectRows } from './project-rows';
import { ProjectSheets } from './project-sheets';

export const Projects = () => {
  const [activeIndex, setActiveIndex] = useState(() => lastProjectIndex(projectSlugs));
  const List = useMedia('(min-width: 64rem)') ? ProjectSheets : ProjectRows;

  return (
    <section id="projects" className="section-rule py-14 md:py-24">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="mb-6 flex items-end justify-between gap-3 md:mb-10">
          <h2 className="section-type max-sm:text-[11vw]!">{reelHeading[0]}</h2>
          <span className="shrink-0 pb-1 font-mono text-xs text-muted-foreground md:text-lg">
            {String(activeIndex + 1).padStart(2, '0')} / {String(projectSummaries.length).padStart(2, '0')}
          </span>
        </div>

        <List activeIndex={activeIndex} onOpen={setActiveIndex} />
      </div>
    </section>
  );
};
