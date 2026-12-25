import './project-footer.css';

import { ArrowLeft, ArrowUp, ArrowUpRight } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';

import { Link } from '@/components/common/link';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { developPrint } from '@/components/motion/develop-print';
import { flyToProject } from '@/components/motion/project-flight';
import { RollText } from '@/components/motion/roll-text';
import { ME } from '@/data/me';
import {
  getProjectCover,
  getProjectPriorityRank,
  getResponsiveImageSrcSet,
  projectSummaries,
  type ProjectSummary
} from '@/data/project-summaries';
import { MotionContext } from '@/experience/experience-context';
import { waitForProject } from '@/lib/project-hero';
import { runViewTransition } from '@/lib/view-transition';

const pad = (n: number) => String(n).padStart(2, '0');

/** How long the browser holds the old page for the next one before its loader may show instead. */
const PAGE_WAIT_MS = 700;

/** The picture as project-footer.css lays it out beside the name: the part it keeps, and how it fades to the left. */
const ART_FOCUS = [0.65, 0.5] as const;
const ART_VEIL = 'linear-gradient(to right, #000 5%, #000c 19%, transparent 50%)';

async function openProject(navigate: () => void, slug: string) {
  const root = document.documentElement;
  root.dataset.projectTransition = 'fade';
  try {
    await runViewTransition(
      async () => {
        navigate();
        await waitForProject(slug, PAGE_WAIT_MS);
      },
      { kind: 'route' }
    );
  } finally {
    delete root.dataset.projectTransition;
  }
}

export function ProjectFooter({ project }: { project?: ProjectSummary }) {
  const motion = useContext(MotionContext);
  const footer = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = footer.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        element.toggleAttribute('data-in-view', entry.isIntersecting);
      },
      { rootMargin: '0px 0px -30% 0px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /** The animated version: the picture beside the name grows into the next page, and the name becomes its heading. */
  const fly = (next: ProjectSummary, navigate: () => void) => {
    const art = footer.current?.querySelector('.project-next-art');
    const image = art?.querySelector('img');
    return flyToProject({
      project: next,
      picture: art && {
        frame: art,
        image,
        focus: ART_FOCUS,
        zoom: image ? image.getBoundingClientRect().width / art.getBoundingClientRect().width : 1,
        veil: ART_VEIL
      },
      name: footer.current?.querySelector<HTMLElement>('.project-next-title'),
      navigate
    });
  };

  return (
    <footer ref={footer} className="project-end">
      {project && (
        <Link
          to={`/projects/${project.slug}`}
          className="project-next"
          routeTransition={(navigate) => (motion ? fly(project, navigate) : openProject(navigate, project.slug))}>
          <div className="content-shell px-5 md:px-8 lg:px-12">
            <div className="project-next-copy">
              <div className="project-next-label">
                Next project
                <span>
                  {pad(getProjectPriorityRank(project.slug))} / {pad(projectSummaries.length)}
                </span>
              </div>
              <h2 className="project-next-title" data-long={project.title.length > 8} data-hover data-glass="caps">
                {project.title}
                <ProjectArrow />
              </h2>
              <div className="project-next-meta">
                {project.category === 'Full-stack' ? 'Full-stack development' : project.category}{' '}
                <span aria-hidden>·</span> {project.year}
              </div>
            </div>
          </div>
          {!failed && (
            <div className="project-next-art">
              <img
                ref={motion ? developPrint : undefined}
                src={getProjectCover(project)}
                srcSet={getResponsiveImageSrcSet(getProjectCover(project))}
                sizes="(min-width: 768px) 65vw, 100vw"
                alt=""
                loading="lazy"
                onError={() => setFailed(true)}
              />
            </div>
          )}
        </Link>
      )}
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <nav aria-label="Project navigation" className="project-end-nav" data-links>
          <Link to="/#projects">
            <ArrowLeft aria-hidden size={18} />
            <RollText text="All projects" hover />
          </Link>
          <a className="project-contact" href={`mailto:${ME.email}`}>
            <RollText text="Get in touch" hover />
            <ArrowUpRight aria-hidden size={18} />
          </a>
          <a href="#hero">
            <RollText text="Back to top" hover />
            <ArrowUp aria-hidden size={18} />
          </a>
        </nav>
      </div>
    </footer>
  );
}
