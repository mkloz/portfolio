import './project-page.css';

import { type CSSProperties, useEffect, useMemo } from 'react';

import { SectionNavigator } from '@/components/common/section-navigator';
import { StepTitle } from '@/components/motion/step-title';
import { usePageScene } from '@/components/space/page-scene';
import { getNextPriorityProject } from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import { useRouteScroll } from '@/hooks/use-route-scroll';
import { rememberProject } from '@/lib/last-project';
import { getProjectAccent } from '@/lib/project-accent';

import { ProjectDemoSection } from './demo-section';
import { GalleryDialog } from './gallery-dialog';
import { galleryTitle } from './gallery-items';
import { ProjectJourneySection } from './journey-section';
import { ProjectFooter } from './project-footer';
import { ProjectGallery } from './project-gallery';
import { ProjectOpening } from './project-opening';
import { projectScene } from './project-scene';
import { TechStackSection } from './tech-stack-section';
import { getProjectTechnologyGroups } from './technology-groups';
import { useProjectViewer } from './use-project-viewer';

export const ProjectDetailPage = ({ project }: { project: Project }) => {
  useRouteScroll(project.slug);
  useEffect(() => rememberProject(project.slug), [project.slug]);
  usePageScene(useMemo(() => projectScene(project), [project]));
  const viewer = useProjectViewer(project.gallery);
  const image = typeof project.image === 'string' ? project.image : project.image.dark;
  const accent = getProjectAccent(project.slug);
  const nextProject = getNextPriorityProject(project.slug);
  const technologyGroups = useMemo(() => getProjectTechnologyGroups(project), [project]);
  const sectionNavigationItems = useMemo(
    () => [
      { id: 'hero', label: 'Overview' },
      ...(project.gallery.length ? [{ id: 'gallery', label: galleryTitle(project.gallery) }] : []),
      { id: 'overview', label: 'What it does' },
      ...(project.demo?.length ? [{ id: 'demo', label: 'Screen recordings' }] : []),
      { id: 'journey', label: 'How I built it' },
      { id: 'tech-stack', label: 'Tools' }
    ],
    [project.demo?.length, project.gallery]
  );

  return (
    <div
      className="project-page min-h-screen text-foreground"
      style={{ '--project': accent.background, '--project-ink': accent.foreground } as CSSProperties}>
      <a
        href="#overview"
        className="fixed left-4 top-4 z-[190] -translate-y-24 bg-primary px-4 py-3 text-primary-foreground focus:translate-y-0">
        Skip to project overview
      </a>
      <main>
        <ProjectOpening project={project} image={image} accent={accent.background} />

        {project.gallery.length > 0 && <ProjectGallery gallery={project.gallery} show={viewer.show} />}

        <section id="overview" className="scroll-mt-8 md:scroll-mt-0 section-rule py-16 md:py-32">
          <div className="content-shell px-5 md:px-8 lg:px-12">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              {/* Beside its list the heading stays in view until the list has passed. */}
              <h2 className="case-study-primary-type lg:sticky lg:top-12 lg:col-span-4 lg:self-start">
                <StepTitle text="What it does" />
              </h2>
              <dl className="border-t border-rule-soft lg:col-span-8">
                {project.highlights.map(({ title, description }) => (
                  <div
                    key={title}
                    className="reactive-capability grid gap-2 border-b border-rule-soft py-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10 md:py-8">
                    <dt className="text-xl font-semibold leading-snug md:text-2xl">{title}</dt>
                    <dd className="max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
                      {description}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {project.demo && project.demo.length > 0 && (
          <ProjectDemoSection project={project} demos={project.demo} fallbackPoster={image} />
        )}

        <ProjectJourneySection project={project} />

        <TechStackSection project={project} technologyGroups={technologyGroups} />
      </main>
      {viewer.dialog && <GalleryDialog {...viewer.dialog} />}
      <ProjectFooter project={nextProject} />
      <SectionNavigator items={sectionNavigationItems} className="project-section-nav 2xl:right-8" />
    </div>
  );
};
