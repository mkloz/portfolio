import { Maximize2 } from 'lucide-react';
import { useCallback, useState } from 'react';

import { Link } from '@/components/common/link';
import { getNextPriorityProject, getResponsiveImageSrcSet } from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import { useRouteScroll } from '@/hooks/use-route-scroll';
import { getProjectAccent } from '@/lib/project-accent';

import { ProjectDemoSection } from './demo-section';
import { GalleryDialog } from './gallery-dialog';
import { ProjectJourneySection } from './journey-section';
import { ProjectHeader } from './project-header';
import { TechStackSection } from './tech-stack-section';
import { getProjectTechnologyGroups } from './technology-groups';

export const ProjectDetailPage = ({ project }: { project: Project }) => {
  useRouteScroll(project.slug);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const image = typeof project.image === 'string' ? project.image : project.image.dark;
  const accent = getProjectAccent(project.slug);
  const nextProject = getNextPriorityProject(project.slug);
  const technologyGroups = getProjectTechnologyGroups(project);
  const closeGallery = useCallback(() => setLightboxIndex(null), []);
  const facts = [
    ['Year', project.yearRange ?? String(project.year)],
    ['Scope', project.category],
    ['Status', project.status],
    ['Code', `${project.stats.linesOfCode} lines`]
  ] as const;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#overview"
        className="fixed left-4 top-4 z-[190] -translate-y-24 bg-primary px-4 py-3 text-primary-foreground focus:translate-y-0">
        Skip to project overview
      </a>
      <ProjectHeader />
      <main>
        <section id="hero" className="content-shell px-5 pb-14 pt-6 md:px-8 md:pb-20 lg:px-12">
          <h1
            className="project-hero-type max-w-full break-words"
            data-mobile-title-size={
              project.title.length <= 6 ? 'short' : project.title.length <= 9 ? 'medium' : 'long'
            }>
            {project.title}
          </h1>

          <div className="mt-8 grid gap-10 border-t border-current/20 pt-8 md:mt-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="max-w-[24ch] text-2xl font-light leading-snug md:text-4xl">{project.tagline}</p>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-foreground/80 md:text-lg">
                {project.description}
              </p>
              <div className="mt-6 flex flex-wrap gap-x-7 text-base md:text-lg">
                {project.website && (
                  <a
                    href={project.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="simple-link inline-flex min-h-11 items-center"
                    style={{ color: accent.background }}>
                    Visit the live product ↗
                  </a>
                )}
                {project.github.map((repo) =>
                  repo.private ? (
                    <span key={repo.link} className="inline-flex min-h-11 items-center text-muted-foreground">
                      {repo.name} (private)
                    </span>
                  ) : (
                    <a
                      key={repo.link}
                      href={repo.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="simple-link inline-flex min-h-11 items-center">
                      {repo.name} ↗
                    </a>
                  )
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 self-start lg:col-span-4 lg:col-start-9">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-lg">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="overview" className="content-shell px-5 py-16 md:px-8 md:py-28 lg:px-12">
          <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
            <h2 className="case-study-primary-type max-w-[14ch] lg:col-span-5">What the product needed to do</h2>
            <ul className="border-t border-current/20 sm:grid sm:grid-cols-2 sm:gap-x-10 lg:col-span-7">
              {project.highlights.map(({ title, description }) => (
                <li key={title} className="border-b border-current/20 py-6">
                  <h3 className="text-xl font-medium leading-tight md:text-2xl">{title}</h3>
                  <p className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {project.demo && project.demo.length > 0 && (
          <ProjectDemoSection project={project} demos={project.demo} fallbackPoster={image} />
        )}

        <ProjectJourneySection project={project} accent={accent} />

        <TechStackSection technologyGroups={technologyGroups} />

        {project.gallery.length > 0 && (
          <section id="gallery" className="content-shell px-5 py-16 md:px-8 md:py-24 lg:px-12">
            <div className="mb-8 grid gap-5 md:mb-10 md:grid-cols-12 md:items-end">
              <h2 className="case-study-supporting-type md:col-span-7">Look closer</h2>
              <p className="max-w-sm text-base leading-relaxed text-muted-foreground md:col-span-5 md:text-lg">
                Open any screen or diagram for a full-size view.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-4">
              {project.gallery.map((item, index) => (
                <button
                  key={item.image}
                  type="button"
                  aria-label={`Open ${item.title} full size`}
                  onClick={() => setLightboxIndex(index)}
                  className="evidence-wall-card group relative flex aspect-video items-center justify-center overflow-hidden bg-card">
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
                  <span className="absolute bottom-3 right-3 flex size-11 translate-y-2 items-center justify-center bg-foreground text-background opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    <Maximize2 className="size-4" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {nextProject && (
          <section className="border-t border-current/20">
            <Link
              to={`/projects/${nextProject.slug}`}
              unstyled
              className="content-shell group grid gap-6 px-5 py-14 md:px-8 md:py-20 lg:px-12">
              <span className="text-sm text-muted-foreground">Next project</span>
              <h2
                className="project-footer-title w-fit max-w-full break-words"
                data-mobile-title-size={
                  nextProject.title.length <= 6 ? 'short' : nextProject.title.length <= 9 ? 'medium' : 'long'
                }>
                {nextProject.title}
                <span
                  aria-hidden="true"
                  className="ml-[0.15em] inline-block text-[0.45em] align-top transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 motion-reduce:transition-none">
                  ↗
                </span>
              </h2>
              <span className="text-base text-muted-foreground md:text-lg">
                {nextProject.year} / {nextProject.category}
              </span>
            </Link>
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
    </div>
  );
};
