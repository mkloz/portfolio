import { ArrowUpRight, LockKeyhole, Maximize2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Link } from '@/components/common/link';
import { SectionNavigator } from '@/components/common/section-navigator';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import {
  getNextPriorityProject,
  getProjectPriorityRank,
  getResponsiveImageSrcSet,
  projectSummaries
} from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { useTheme } from '@/hooks/theme.store';
import { useRouteScroll } from '@/hooks/use-route-scroll';
import { getProjectAccent } from '@/lib/project-accent';
import { celebrateProjectJourney, readProjectJourney, visitProject, writeProjectJourney } from '@/lib/project-journey';

import { ProjectDemoSection } from './demo-section';
import { GalleryDialog } from './gallery-dialog';
import { ProjectJourneySection } from './journey-section';
import { ProjectHeader } from './project-header';
import { SIGNAL_COLORS } from './signal-colors';
import { ProjectSignalRail } from './signal-rail';
import { TechStackSection } from './tech-stack-section';
import { getProjectTechnologyGroups } from './technology-groups';
import { PROJECT_SYSTEM_META } from './technology-groups';

const PORTFOLIO_PROJECT_SLUGS = projectSummaries.map((project) => project.slug);
const GALLERY_DIAGRAM_PATTERN = /diagram|schema|openapi|readme|stack/i;

export const ProjectDetailPage = ({ project }: { project: Project }) => {
  useRouteScroll(project.slug);
  const navigate = useNavigate();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [projectJourney, setProjectJourney] = useState(() => readProjectJourney(PORTFOLIO_PROJECT_SLUGS));
  const [showJourneyComplete, setShowJourneyComplete] = useState(false);
  const { theme } = useTheme();
  const image = typeof project.image === 'string' ? project.image : project.image[theme];
  const journeyRedirectRef = useRef<number | null>(null);
  const accent = getProjectAccent(project.slug);
  const currentProjectRank = getProjectPriorityRank(project.slug);
  const nextProject = getNextPriorityProject(project.slug);
  const nextProjectRank = nextProject ? getProjectPriorityRank(nextProject.slug) : undefined;
  const projectCount = projectSummaries.length;
  const visitedProjectCount = projectJourney.visited.length;
  const projectJourneyProgress = projectCount > 0 ? visitedProjectCount / projectCount : 0;
  const technologyGroups = getProjectTechnologyGroups(project);
  const projectFlowItems = project.highlights.map((highlight, index) => ({
    label: highlight.title,
    color: SIGNAL_COLORS[index % SIGNAL_COLORS.length]
  }));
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
      { id: 'overview', label: 'Features', color: '#ffd400' },
      ...(project.demo?.length ? [{ id: 'demo', label: 'Demo', color: '#465bff' }] : []),
      { id: 'journey', label: 'How I built it', color: '#74f0b3' },
      { id: 'tech-stack', label: 'Tools', color: '#6c4eff' },
      ...(project.gallery.length ? [{ id: 'gallery', label: 'Gallery', color: '#ff583d' }] : [])
    ],
    [accent.background, project.demo?.length, project.gallery.length]
  );

  useEffect(() => {
    const nextJourney = visitProject(
      readProjectJourney(PORTFOLIO_PROJECT_SLUGS),
      project.slug,
      PORTFOLIO_PROJECT_SLUGS
    );
    writeProjectJourney(nextJourney);
    // The visited-projects record lives in storage, outside React.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProjectJourney(nextJourney);
  }, [project.slug]);

  useEffect(() => {
    const journeyIsComplete =
      projectJourney.visited.length === PORTFOLIO_PROJECT_SLUGS.length && !projectJourney.celebrated;
    if (!journeyIsComplete) return;

    const revealCompletionAtPageEnd = () => {
      const remainingDistance = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      if (remainingDistance > Math.min(240, window.innerHeight * 0.2)) return;

      const completedJourney = celebrateProjectJourney(projectJourney, PORTFOLIO_PROJECT_SLUGS);
      writeProjectJourney(completedJourney);
      setProjectJourney(completedJourney);
      setShowJourneyComplete(true);
    };

    revealCompletionAtPageEnd();
    window.addEventListener('scroll', revealCompletionAtPageEnd, { passive: true });
    window.addEventListener('resize', revealCompletionAtPageEnd);
    return () => {
      window.removeEventListener('scroll', revealCompletionAtPageEnd);
      window.removeEventListener('resize', revealCompletionAtPageEnd);
    };
  }, [projectJourney]);

  useEffect(() => {
    if (!showJourneyComplete) return;

    journeyRedirectRef.current = window.setTimeout(() => navigate('/#contact'), 3600);
    return () => {
      if (journeyRedirectRef.current) window.clearTimeout(journeyRedirectRef.current);
    };
  }, [navigate, showJourneyComplete]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#overview"
        className="fixed left-4 top-4 z-[190] -translate-y-24 bg-primary px-4 py-3 text-primary-foreground focus:translate-y-0">
        Skip to project overview
      </a>
      <ProjectHeader />
      <SectionNavigator items={sectionNavigationItems} className="2xl:right-8" />
      <main>
        <section id="hero" className="relative overflow-hidden border-b border-current/25">
          <div className="content-shell px-5 pb-8 pt-8 md:px-8 md:pb-12 md:pt-8 lg:px-12">
            <div className="border-y border-current/25">
              <div className="flex min-h-14 items-center justify-between gap-6 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {/* Insets leave room for the header controls that rest in this row at the top. */}
                <span className="whitespace-nowrap pl-14">
                  Case study {String(currentProjectRank ?? 1).padStart(2, '0')} /{' '}
                  {String(projectCount).padStart(2, '0')}
                </span>
                <ExperienceSwitch className="inline-flex min-h-11 items-center whitespace-nowrap text-foreground underline-offset-4 hover:underline aria-pressed:underline" />
                {/* On phones the progress bar below carries this count. */}
                <span className="hidden whitespace-nowrap pr-14 text-right sm:inline">
                  Viewed {String(visitedProjectCount).padStart(2, '0')} / {String(projectCount).padStart(2, '0')}
                </span>
              </div>
              <span
                role="progressbar"
                aria-label="Portfolio case studies viewed"
                aria-valuemin={0}
                aria-valuemax={projectCount}
                aria-valuenow={visitedProjectCount}
                className="block h-2 overflow-hidden bg-current/10">
                <span
                  className="block h-full origin-left transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  style={{ backgroundColor: accent.background, transform: `scaleX(${projectJourneyProgress})` }}
                />
              </span>
            </div>

            <div className="grid border-b border-current/25 lg:grid-cols-12">
              <div className="relative flex min-h-0 flex-col justify-end py-10 lg:col-span-8 lg:min-h-[30rem] lg:border-r lg:border-current/25 lg:py-14 lg:pr-12">
                <h1
                  className="project-hero-type interactive-type reactive-heading max-w-full break-words"
                  data-mobile-title-size={
                    project.title.length <= 6 ? 'short' : project.title.length <= 9 ? 'medium' : 'long'
                  }>
                  {project.title}
                  <span style={{ color: accent.background }}>.</span>
                </h1>
                <p className="mt-6 max-w-[22ch] text-[1.5rem] font-black leading-[1.04] tracking-[-0.025em] md:mt-9 md:text-[clamp(1.75rem,2.5vw,2.625rem)]">
                  {project.tagline}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-7 py-7 lg:col-span-4 lg:min-h-[30rem] lg:gap-10 lg:py-10 lg:pl-10">
                <p className="max-w-[30rem] text-lg font-semibold leading-relaxed md:text-xl">{project.description}</p>
                <dl className="border-t border-current/25">
                  {[
                    ['Scope', project.category],
                    ['Year', project.yearRange ?? project.year],
                    ['Status', project.status],
                    ['Code', `${project.stats.linesOfCode} lines`],
                    ['Coverage', `${technologyGroups.length} parts of the product`]
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="reactive-meta-row grid grid-cols-[5.25rem_1fr] gap-4 border-b border-current/25 py-3.5 md:grid-cols-[6rem_1fr] md:gap-5 md:py-4">
                      <dt className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-current/25 md:flex md:flex-wrap md:items-center md:gap-x-8 md:gap-y-2 md:py-5">
              <span
                className="hidden h-3 w-3 shrink-0 md:block"
                style={{ backgroundColor: accent.background }}
                aria-hidden="true"
              />
              {project.website && (
                <a
                  href={project.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-signal
                  data-signal-color={accent.background}
                  className="group col-span-2 inline-flex min-h-14 items-center justify-between gap-2 border-b border-current/25 px-3 font-bold md:min-h-12 md:justify-start md:border-current/50 md:px-0">
                  Visit the live product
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
                    className="inline-flex min-h-14 items-center gap-2 border-r border-current/25 px-3 font-bold text-muted-foreground last:border-r-0 md:min-h-12 md:border-r-0 md:px-0">
                    <LockKeyhole className="size-4" aria-hidden="true" />
                    {repo.name}
                    <span className="text-xs font-semibold uppercase tracking-[0.08em]">Private</span>
                  </span>
                ) : (
                  <a
                    key={repo.link}
                    href={repo.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-signal
                    data-signal-color={accent.background}
                    className="group inline-flex min-h-14 items-center gap-2 border-r border-current/25 px-3 font-bold text-muted-foreground last:border-r-0 hover:text-foreground md:min-h-12 md:border-r-0 md:px-0">
                    <GitHubOutline className="size-4" aria-hidden="true" />
                    {repo.name}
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

        <ProjectSignalRail items={projectFlowItems} label={`${project.title} product flow`} duration={34} />

        <section id="overview" className="border-b border-current/25 py-16 md:py-32">
          <div className="content-shell px-5 md:px-8 lg:px-12">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <div className="lg:sticky lg:top-24">
                  <h2 className="case-study-primary-type max-w-[10ch]">What the product needed to do.</h2>
                </div>
              </div>
              <div className="grid border-t-2 border-current sm:grid-cols-2 lg:col-span-7">
                {project.highlights.map(({ title, description, icon: Icon }, index) => (
                  <article
                    key={title}
                    className="reactive-capability grid min-h-0 grid-cols-[2rem_minmax(0,1fr)_auto] grid-rows-[auto_1fr] gap-x-3 gap-y-3 border-b border-current/25 px-4 py-5 sm:min-h-56 sm:gap-x-4 sm:p-6 sm:odd:border-r md:grid-cols-[2.5rem_minmax(0,1fr)_auto] md:p-8">
                    <span className="self-center font-mono text-base font-bold text-muted-foreground">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 className="self-center text-xl font-black leading-none tracking-[-0.02em] md:text-2xl">
                      {title}
                    </h3>
                    <Icon
                      className="size-5 self-center md:size-6"
                      style={{ color: accent.background }}
                      aria-hidden="true"
                    />
                    <p className="col-span-2 col-start-2 row-start-2 max-w-md text-base leading-relaxed text-muted-foreground">
                      {description}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {project.demo && project.demo.length > 0 && (
          <ProjectDemoSection project={project} demos={project.demo} accent={accent} fallbackPoster={image} />
        )}

        <ProjectJourneySection project={project} accent={accent} />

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
              <div className="mb-8 grid gap-5 border-t-2 border-current pt-5 md:mb-10 md:grid-cols-12 md:items-end">
                <h2 className="case-study-supporting-type md:col-span-7">Look closer.</h2>
                <div className="flex items-end justify-between gap-5 md:col-span-5">
                  <p className="max-w-sm text-base leading-relaxed text-muted-foreground md:text-lg">
                    Open any screen or diagram for a full-size view.
                  </p>
                  <span className="shrink-0 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {String(project.gallery.length).padStart(2, '0')} items
                  </span>
                </div>
              </div>
              <div className="evidence-wall grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-4">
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
                    className="evidence-wall-card group relative flex aspect-video items-center justify-center overflow-hidden border border-[#080808] bg-[#080808]">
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
          <section className="relative bg-foreground text-background">
            <span
              className="absolute inset-x-0 top-0 h-2"
              style={{ backgroundColor: getProjectAccent(nextProject.slug).background }}
              aria-hidden="true"
            />
            <Link
              to={`/projects/${nextProject.slug}`}
              unstyled
              className="content-shell group grid min-h-[20rem] content-between px-5 py-14 md:min-h-[26rem] md:px-8 md:py-20 lg:px-12">
              <div className="flex items-center justify-between gap-3 whitespace-nowrap font-mono text-[0.6rem] uppercase tracking-[0.08em] text-background/70 sm:text-xs sm:tracking-[0.12em]">
                <span className="shrink-0">Next project</span>
                <span className="min-w-0 text-right leading-none">
                  {nextProjectRank !== undefined && (
                    <>
                      {String(nextProjectRank).padStart(2, '0')} / {String(projectCount).padStart(2, '0')} &middot;{' '}
                    </>
                  )}
                  {nextProject.category} / {nextProject.year}
                </span>
              </div>
              <h2
                className="project-footer-title relative w-fit max-w-full break-words font-black leading-[0.82] tracking-[-0.04em]"
                data-signal
                data-signal-color={getProjectAccent(nextProject.slug).background}
                data-mobile-title-size={
                  nextProject.title.length <= 6 ? 'short' : nextProject.title.length <= 9 ? 'medium' : 'long'
                }>
                {nextProject.title}
              </h2>
              <span className="inline-flex min-h-12 items-center gap-2 justify-self-start border-b border-current text-lg font-bold">
                View next project
                <ArrowUpRight className="transition-transform duration-200 group-hover:rotate-45" aria-hidden="true" />
              </span>
            </Link>
            <div className="content-shell pointer-events-none absolute inset-x-0 bottom-14 flex justify-end px-5 md:bottom-20 md:px-8 lg:px-12">
              <ExperienceSwitch className="pointer-events-auto inline-flex min-h-12 items-center whitespace-nowrap font-mono text-xs font-semibold tracking-[0.1em] underline-offset-4 hover:underline aria-pressed:underline" />
            </div>
          </section>
        )}
      </main>

      {lightboxIndex !== null && (
        <GalleryDialog
          gallery={project.gallery}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={closeGallery}
        />
      )}

      {showJourneyComplete && (
        <div
          className="project-journey-complete fixed inset-0 z-[200] flex bg-[#080808] px-5 text-[#f4f2ed] md:px-8 lg:px-12"
          role="status"
          aria-live="polite">
          <span className="absolute inset-x-0 top-0 flex h-2" aria-hidden="true">
            {SIGNAL_COLORS.slice(0, 4).map((color, index) => (
              <span
                key={color}
                className="project-journey-signal w-1/4 origin-left"
                style={{ backgroundColor: color, animationDelay: `${index * 80}ms` }}
              />
            ))}
          </span>
          <div className="content-shell flex flex-1 flex-col justify-between py-12 md:py-16">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#f4f2ed]/55">
              {String(projectCount).padStart(2, '0')} / {String(projectCount).padStart(2, '0')} · Portfolio viewed
            </p>
            <div className="project-journey-message">
              <h2 className="max-w-[9ch] text-[clamp(3.75rem,8vw,6rem)] font-black leading-[0.82] tracking-[-0.04em]">
                Thank you<span className="text-[#ff583d]">.</span>
              </h2>
              <p className="mt-7 max-w-md text-xl font-semibold leading-relaxed text-[#f4f2ed]/70">
                You made it through all {projectCount} projects. If one sparked an idea, I&apos;d love to hear about it.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <button
                type="button"
                onClick={() => navigate('/#contact')}
                className="group inline-flex min-h-12 items-center gap-3 border-b border-current text-lg font-bold">
                Get in touch
                <ArrowUpRight
                  className="size-5 transition-transform duration-200 group-hover:rotate-45 group-focus-visible:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (journeyRedirectRef.current) window.clearTimeout(journeyRedirectRef.current);
                  setShowJourneyComplete(false);
                }}
                className="min-h-12 text-sm font-semibold text-[#f4f2ed]/60 hover:text-[#f4f2ed] focus-visible:text-[#f4f2ed]">
                Stay on this case study
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
