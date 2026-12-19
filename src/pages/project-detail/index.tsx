import { ArrowUpRight, LockKeyhole, Maximize2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';

import { Link } from '@/components/common/link';
import { SectionNavigator } from '@/components/common/section-navigator';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { RollText } from '@/components/motion/roll-text';
import { getNextPriorityProject, getResponsiveImageSrcSet } from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import { useTheme } from '@/hooks/theme.store';
import { useRouteScroll } from '@/hooks/use-route-scroll';
import { getProjectAccent } from '@/lib/project-accent';

import { ProjectDemoSection } from './demo-section';
import { GalleryDialog } from './gallery-dialog';
import { ProjectJourneySection } from './journey-section';
import { ProjectHeader } from './project-header';
import { SIGNAL_COLORS } from './signal-colors';
import { ProjectSignalRail } from './signal-rail';
import { TechStackSection } from './tech-stack-section';
import { getProjectTechnologyGroups } from './technology-groups';
import { PROJECT_SYSTEM_META } from './technology-groups';

const GALLERY_DIAGRAM_PATTERN = /diagram|schema|openapi|readme|stack/i;

export const ProjectDetailPage = ({ project }: { project: Project }) => {
  useRouteScroll(project.slug);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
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
  const closeGallery = useCallback(() => setLightboxIndex(null), []);
  const sectionNavigationItems = useMemo(
    () => [
      { id: 'hero', label: 'Overview', color: accent.background },
      { id: 'overview', label: 'What it does', color: '#f2f2f2' },
      ...(project.demo?.length ? [{ id: 'demo', label: 'Screen recordings', color: '#f2f2f2' }] : []),
      { id: 'journey', label: 'How I built it', color: '#f2f2f2' },
      { id: 'tech-stack', label: 'Tools', color: '#f2f2f2' },
      ...(project.gallery.length ? [{ id: 'gallery', label: 'Screens and diagrams', color: '#f2f2f2' }] : [])
    ],
    [accent.background, project.demo?.length, project.gallery.length]
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#overview"
        className="fixed left-4 top-4 z-[190] -translate-y-24 bg-primary px-4 py-3 text-primary-foreground focus:translate-y-0">
        Skip to project overview
      </a>
      <ProjectHeader />
      <main>
        <section id="hero" className="relative overflow-hidden border-b border-current/25">
          <div className="content-shell px-5 pb-8 pt-8 md:px-8 md:pb-12 md:pt-8 lg:px-12">
            <div className="border-y border-current/25">
              <div className="flex min-h-14 items-center text-sm text-muted-foreground">
                {/* The inset leaves room for the home button, which rests in this row. */}
                <span className="whitespace-nowrap pl-14">Mykhailo Kloz</span>
              </div>
            </div>

            <div className="grid border-b border-current/25 lg:grid-cols-12">
              <div className="relative flex min-h-0 flex-col justify-end pb-6 pt-10 lg:col-span-8 lg:min-h-[30rem] lg:border-r lg:border-current/25 lg:py-14 lg:pr-12">
                <h1
                  className="project-hero-type interactive-type reactive-heading max-w-full break-words"
                  data-mobile-title-size={
                    project.title.length <= 6 ? 'short' : project.title.length <= 9 ? 'medium' : 'long'
                  }>
                  {project.title}
                </h1>
                <p className="mt-6 max-w-[22ch] text-[1.5rem] font-bold leading-[1.04] tracking-[-0.025em] md:mt-9 md:text-[clamp(1.75rem,2.5vw,2.625rem)]">
                  {project.tagline}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-7 pb-7 lg:col-span-4 lg:min-h-[30rem] lg:gap-10 lg:py-10 lg:pl-10">
                <p className="max-w-[30rem] text-lg font-semibold leading-relaxed md:text-xl">{project.description}</p>
                <dl className="border-t border-current/25">
                  {[
                    ['Scope', project.category],
                    ['Year', project.yearRange ?? project.year],
                    ['Status', project.status],
                    ['Code', `${project.stats.linesOfCode} lines`]
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="reactive-meta-row grid grid-cols-[5.25rem_1fr] gap-4 border-b border-current/25 py-3.5 md:grid-cols-[6rem_1fr] md:gap-5 md:py-4">
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-current/25 md:flex md:flex-wrap md:items-center md:gap-x-8 md:gap-y-2 md:py-5">
              {project.website && (
                <a
                  href={project.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-signal
                  data-signal-color={accent.background}
                  className="group col-span-2 inline-flex min-h-14 items-center justify-between gap-2 whitespace-nowrap border-b border-current/25 px-3 font-bold md:min-h-12 md:justify-start md:border-current/50 md:px-0">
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
                    className="inline-flex min-h-14 items-center gap-2 whitespace-nowrap border-r border-current/25 px-3 font-bold text-muted-foreground last:border-r-0 md:min-h-12 md:border-r-0 md:px-0">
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
                    className="group inline-flex min-h-14 items-center gap-2 whitespace-nowrap border-r border-current/25 px-3 font-bold text-muted-foreground last:border-r-0 hover:text-foreground md:min-h-12 md:border-r-0 md:px-0">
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

        <section id="overview" className="border-b border-current/25 py-16 md:py-32">
          <div className="content-shell px-5 md:px-8 lg:px-12">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              {/* Beside its list the heading stays in view, under the home button, until the list has passed. */}
              <h2 className="case-study-primary-type lg:sticky lg:top-28 lg:col-span-4 lg:self-start">What it does</h2>
              <dl className="border-t border-current/25 lg:col-span-8">
                {project.highlights.map(({ title, description }) => (
                  <div
                    key={title}
                    className="reactive-capability grid gap-2 border-b border-current/25 py-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10 md:py-8">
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
          <ProjectDemoSection project={project} demos={project.demo} accent={accent} fallbackPoster={image} />
        )}

        <ProjectJourneySection project={project} />

        <TechStackSection project={project} technologyGroups={technologyGroups} />

        <ProjectSignalRail
          items={technologySignalItems}
          label={`${project.title} technology stack`}
          reverse
          duration={58}
        />

        {project.gallery.length > 0 && (
          <section id="gallery" className="border-b border-current/25 py-16 md:py-24">
            <div className="content-shell px-5 md:px-8 lg:px-12">
              <div className="mb-8 border-t-2 border-current pt-5 md:mb-10">
                <h2 className="case-study-supporting-type">Screens and diagrams</h2>
              </div>
              <div className="evidence-wall grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4 xl:gap-4">
                {project.gallery.map((item, index) => (
                  <button
                    key={item.image}
                    type="button"
                    aria-label={`Open ${item.title} full size`}
                    onClick={() => setLightboxIndex(index)}
                    data-cursor="Inspect"
                    data-gallery-kind={GALLERY_DIAGRAM_PATTERN.test(item.title) ? 'diagram' : 'screen'}
                    data-signal
                    data-signal-color={SIGNAL_COLORS[index % SIGNAL_COLORS.length]}
                    className="evidence-wall-card group relative flex aspect-video items-center justify-center overflow-hidden border border-[#0b0b0b] bg-[#0b0b0b]">
                    <img
                      src={item.image}
                      srcSet={getResponsiveImageSrcSet(item.image)}
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 25vw"
                      width={960}
                      height={540}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="evidence-wall-image size-full"
                    />
                    <span
                      className="evidence-wall-signal absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-150 group-hover:scale-x-100 group-focus-visible:scale-x-100"
                      style={{ backgroundColor: SIGNAL_COLORS[index % SIGNAL_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="evidence-wall-open absolute bottom-3 right-3 flex size-11 translate-y-2 items-center justify-center bg-foreground text-background opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                      <Maximize2 className="size-4" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {nextProject && (
          <section className="group/next relative border-t border-current/25">
            <span
              className="absolute inset-x-0 top-0 h-1 origin-left scale-x-[0.08] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within/next:scale-x-100 group-hover/next:scale-x-100 motion-reduce:transition-none"
              style={{ backgroundColor: getProjectAccent(nextProject.slug).background }}
              aria-hidden="true"
            />
            <Link
              to={`/projects/${nextProject.slug}`}
              unstyled
              className="content-shell group grid min-h-[20rem] content-between px-5 py-14 md:min-h-[26rem] md:px-8 md:py-20 lg:px-12">
              <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                <span>Next project</span>
                <span>
                  {nextProject.category}, {nextProject.year}
                </span>
              </div>
              <h2
                className="project-footer-title relative w-fit max-w-full break-words leading-[0.85]"
                data-signal
                data-signal-color={getProjectAccent(nextProject.slug).background}
                data-mobile-title-size={
                  nextProject.title.length <= 6 ? 'short' : nextProject.title.length <= 9 ? 'medium' : 'long'
                }>
                {nextProject.title}
              </h2>
              <span className="inline-flex min-h-12 items-center gap-2 justify-self-start whitespace-nowrap border-b border-current text-lg font-bold">
                <RollText text="View next project" hover />
                <ArrowUpRight className="transition-transform duration-200 group-hover:rotate-45" aria-hidden="true" />
              </span>
            </Link>
          </section>
        )}
      </main>
      <SectionNavigator items={sectionNavigationItems} className="2xl:right-8" />

      {lightboxIndex !== null && (
        <GalleryDialog
          gallery={project.gallery}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={closeGallery}
        />
      )}
    </div>
  );
};
