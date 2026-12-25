import './project-opening.css';

import { ArrowUpRight, LockKeyhole } from 'lucide-react';
import { useContext, useEffect, useRef } from 'react';
import { useNavigationType } from 'react-router-dom';

import { PageHeader } from '@/components/common/page-header';
import { GitHubOutline } from '@/components/icons/lucide-brands';
import { RollText } from '@/components/motion/roll-text';
import { getResponsiveImageSrcSet } from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import { MotionContext } from '@/experience/experience-context';

import { ProjectName } from './project-name';
import { RollFigures } from './roll-figures';

/**
 * The first screen of a project's page: its name and what it is. In the animated version it has its picture too, which
 * it opened out of; the simple version has the facts there, in a column of their own.
 */
export function ProjectOpening({ project, image, accent }: { project: Project; image: string; accent: string }) {
  const motion = useContext(MotionContext);
  const heading = useRef<HTMLHeadingElement>(null);
  // Opened from a link, the page takes focus at its heading, as a full page load would start a reader at its top.
  // Back, forward and a direct visit leave focus to the browser.
  const opened = useNavigationType() === 'PUSH';
  useEffect(() => {
    if (opened) heading.current?.focus({ preventScroll: true });
    // Opening a screenshot is a navigation too, on the same page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.slug]);

  const picture = motion && (
    <span className="board-inside">
      <img
        src={image}
        srcSet={getResponsiveImageSrcSet(image)}
        sizes="(min-width: 64rem) 56vw, 100vw"
        width={960}
        height={566}
        alt=""
        fetchPriority="high"
      />
    </span>
  );
  const facts = [
    ['Scope', project.category],
    ['Year', project.yearRange ?? project.year],
    ['Status', project.status],
    ['Code', `${project.linesOfCode} ${motion ? 'lines of code' : 'lines'}`]
  ];

  const description = <p className="project-description">{project.description}</p>;
  const factList = (
    <dl className="project-facts">
      {facts.map(([label, value], i) => (
        <div key={label}>
          {/* Beside the picture the facts speak for themselves. */}
          <dt className={motion ? 'sr-only' : undefined}>{label}</dt>
          <dd>
            <RollFigures text={String(value)} after={i * 90} />
          </dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section id="hero" data-project={project.slug} className="relative isolate overflow-hidden section-rule">
      <div className="content-shell px-5 pb-10 pt-2 md:px-8 md:pb-14 md:pt-3 lg:px-12">
        <PageHeader back />
        <div className="project-opening">
          <div className="project-opening-words">
            <ProjectName project={project} ref={heading} />
            <p className="project-tagline">{project.tagline}</p>
            {motion && description}
          </div>
          {!motion && (
            <div className="project-opening-side">
              {description}
              {factList}
            </div>
          )}

          {motion &&
            (project.website ? (
              <a
                href={project.website}
                target="_blank"
                rel="noopener noreferrer"
                className="board project-cover"
                data-tilt
                data-cursor="Visit"
                data-glass="turned"
                aria-label={`Visit ${project.title}`}>
                {picture}
              </a>
            ) : (
              <div className="board project-cover" data-tilt data-hover data-glass="turned">
                {picture}
              </div>
            ))}

          <div className="project-links" data-links>
            {project.website && (
              <a href={project.website} target="_blank" rel="noopener noreferrer" className="live-link group">
                <RollText text="Open the live site" hover />
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            )}
            {project.github.map(({ name, link, private: hidden }) =>
              hidden ? (
                <span key={link} title="Private repository">
                  <LockKeyhole className="size-4" aria-hidden="true" />
                  {name}
                  <span className="sr-only">, private</span>
                </span>
              ) : (
                <a
                  key={link}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-signal
                  data-signal-color={accent}
                  className="group">
                  <GitHubOutline className="size-4" aria-hidden="true" />
                  <RollText text={name} hover />
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              )
            )}
          </div>

          {motion && factList}
        </div>
      </div>
    </section>
  );
}
