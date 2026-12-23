import { ArrowUpRight, LockKeyhole } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useNavigationType } from 'react-router-dom';

import { PageHeader } from '@/components/common/page-header';
import { SectionNavigator } from '@/components/common/section-navigator';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { RollText } from '@/components/motion/roll-text';
import { StepTitle } from '@/components/motion/step-title';
import { getNextPriorityProject } from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import { useTheme } from '@/hooks/theme.store';
import { useRouteScroll } from '@/hooks/use-route-scroll';
import { rememberProject } from '@/lib/last-project';
import { getProjectAccent } from '@/lib/project-accent';

import { ProjectDemoSection } from './demo-section';
import { GalleryDialog } from './gallery-dialog';
import { galleryTitle } from './gallery-items';
import { ProjectJourneySection } from './journey-section';
import { ProjectFooter } from './project-footer';
import { ProjectGallery } from './project-gallery';
import { ProjectSignalRail } from './signal-rail';
import { TechStackSection } from './tech-stack-section';
import { getProjectTechnologyGroups } from './technology-groups';
import { PROJECT_SYSTEM_META } from './technology-groups';
import { useProjectViewer } from './use-project-viewer';

export const ProjectDetailPage = ({ project }: { project: Project }) => {
  useRouteScroll(project.slug);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Opened from a link, the page takes focus at its heading, as a full page load would start a reader at its top.
  // Back, forward and a direct visit leave focus to the browser.
  const opened = useNavigationType() === 'PUSH';
  useEffect(() => {
    rememberProject(project.slug);
    if (opened) headingRef.current?.focus({ preventScroll: true });
    // Opening a screenshot is a navigation too, on the same page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.slug]);
  const viewer = useProjectViewer(project.gallery);
  const { theme } = useTheme();
  const image = typeof project.image === 'string' ? project.image : project.image[theme];
  const accent = getProjectAccent(project.slug);
  const nextProject = getNextPriorityProject(project.slug);
  const technologyGroups = getProjectTechnologyGroups(project);
  const technologySignalItems = technologyGroups.flatMap((group) =>
    group.technologies.map((technology) => ({
      label: technology,
      color: PROJECT_SYSTEM_META[group.name].color
    }))
  );
  const sectionNavigationItems = useMemo(
    () => [
      { id: 'hero', label: 'Overview', color: accent.background },
      ...(project.gallery.length ? [{ id: 'gallery', label: galleryTitle(project.gallery), color: '#f2f2f2' }] : []),
      { id: 'overview', label: 'What it does', color: '#f2f2f2' },
      ...(project.demo?.length ? [{ id: 'demo', label: 'Screen recordings', color: '#f2f2f2' }] : []),
      { id: 'journey', label: 'How I built it', color: '#f2f2f2' },
      { id: 'tech-stack', label: 'Tools', color: '#f2f2f2' }
    ],
    [accent.background, project.demo?.length, project.gallery]
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#overview"
        className="fixed left-4 top-4 z-[190] -translate-y-24 bg-primary px-4 py-3 text-primary-foreground focus:translate-y-0">
        Skip to project overview
      </a>
      <main>
        <section id="hero" data-project={project.slug} className="relative isolate overflow-hidden section-rule">
          <div className="content-shell px-5 pb-8 pt-2 md:px-8 md:pb-12 md:pt-3 lg:px-12">
            <PageHeader />

            <div className="grid border-b border-rule lg:grid-cols-12">
              <div className="relative flex min-h-0 flex-col justify-end pb-6 pt-10 lg:col-span-8 lg:min-h-[30rem] lg:py-14 lg:pr-12 column-guide">
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="project-hero-type interactive-type reactive-heading max-w-full break-words"
                  data-mobile-title-size={
                    project.title.length <= 6 ? 'short' : project.title.length <= 9 ? 'medium' : 'long'
                  }>
                  <StepTitle text={project.title} />
                </h1>
                <p className="mt-6 max-w-[22ch] text-[1.5rem] font-bold leading-[1.04] tracking-[-0.025em] md:mt-9 md:text-[clamp(1.75rem,2.5vw,2.625rem)]">
                  {project.tagline}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-7 pb-7 lg:col-span-4 lg:min-h-[30rem] lg:gap-10 lg:py-10 lg:pl-10">
                <p className="max-w-[30rem] text-lg font-semibold leading-relaxed md:text-xl">{project.description}</p>
                <dl className="border-t border-rule-soft">
                  {[
                    ['Scope', project.category],
                    ['Year', project.yearRange ?? project.year],
                    ['Status', project.status],
                    ['Code', `${project.stats.linesOfCode} lines written`]
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="reactive-meta-row grid grid-cols-[5.25rem_1fr] gap-4 border-b border-rule-soft py-3.5 md:grid-cols-[6rem_1fr] md:gap-5 md:py-4">
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-rule-soft md:flex md:flex-wrap md:items-center md:gap-x-8 md:gap-y-2 md:py-5">
              {project.website && (
                <a
                  href={project.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-signal
                  data-signal-color={accent.background}
                  className="group col-span-2 inline-flex min-h-14 items-center justify-between gap-2 whitespace-nowrap border-b border-rule-soft px-3 font-bold md:min-h-12 md:justify-start md:border-b-0 md:px-0">
                  <RollText text="Visit the live product" hover />
                  <ArrowUpRight
                    className="size-4 transition-transform group-hover:rotate-45 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </a>
              )}
              {project.github.map((repo) =>
                repo.private ? (
                  <span
                    key={repo.link}
                    className="inline-flex min-h-14 items-center gap-1.5 flex-wrap text-sm sm:text-base border-r border-rule-soft px-3 font-bold text-muted-foreground last:border-r-0 md:min-h-12 md:border-r-0 md:px-0">
                    <LockKeyhole className="size-4" aria-hidden="true" />
                    {repo.name}
                    <span className="font-normal">(private)</span>
                  </span>
                ) : (
                  <a
                    key={repo.link}
                    href={repo.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-signal
                    data-signal-color={accent.background}
                    className="group inline-flex min-h-14 items-center gap-2 whitespace-nowrap border-r border-rule-soft px-3 font-bold text-muted-foreground last:border-r-0 hover:text-foreground md:min-h-12 md:border-r-0 md:px-0">
                    <GitHubOutline className="size-4" aria-hidden="true" />
                    <RollText text={repo.name} hover />
                    <ArrowUpRight
                      className="size-3.5 transition-transform group-hover:rotate-45 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </a>
                )
              )}
            </div>
          </div>
        </section>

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

        <ProjectSignalRail
          items={technologySignalItems}
          label={`${project.title} technology stack`}
          reverse
          duration={58}
        />
      </main>
      {viewer.dialog && <GalleryDialog {...viewer.dialog} />}
      <ProjectFooter project={nextProject} />
      <SectionNavigator items={sectionNavigationItems} className="project-section-nav 2xl:right-8" />
    </div>
  );
};
