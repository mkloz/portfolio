import { Link } from '@/components/common/link';
import { reelHeading } from '@/data/cinematic/home-copy';
import { getResponsiveImageSrcSet, projectSummaries, type ProjectSummary } from '@/data/project-summaries';

// The motion version's reel as a still list. With a mouse the pictures are black and white until pointed at;
// on touch they keep their colour, as nothing can point at them.
const preview = (project: ProjectSummary) => (typeof project.image === 'string' ? project.image : project.image.dark);
const publicRepository = (project: ProjectSummary) => project.github.find((repository) => !repository.private);

export const Projects = () => {
  const [title, subtitle] = reelHeading;

  return (
    <section
      id="projects"
      aria-labelledby="projects-title"
      className="content-shell px-5 py-20 md:px-8 md:py-32 lg:px-12">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
        <h2 id="projects-title" className="section-type lg:col-span-7">
          {title}
        </h2>
        <p className="text-lg text-muted-foreground lg:col-span-5">{subtitle}</p>
      </div>

      <ul className="mt-12 border-t border-current/20 md:mt-16">
        {projectSummaries.map((project, index) => {
          const repository = publicRepository(project);
          const image = preview(project);
          return (
            <li
              key={project.slug}
              className="group/project relative grid gap-5 border-b border-current/20 py-8 md:grid-cols-12 md:gap-10 md:py-10">
              <div className="overflow-hidden bg-card md:col-span-5">
                <img
                  src={image}
                  srcSet={getResponsiveImageSrcSet(image)}
                  sizes="(max-width: 767px) calc(100vw - 2.5rem), 38vw"
                  alt=""
                  loading={index < 2 ? 'eager' : 'lazy'}
                  decoding="async"
                  className="aspect-[16/10] w-full object-cover object-top transition-[filter,transform] duration-500 [@media(hover:hover)]:grayscale group-focus-within/project:grayscale-0 group-hover/project:scale-[1.02] group-hover/project:grayscale-0 motion-reduce:transition-none"
                />
              </div>
              <div className="flex min-w-0 flex-col md:col-span-7">
                <h3 className="simple-project-title">
                  <Link
                    to={`/projects/${project.slug}`}
                    unstyled
                    className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-current">
                    {project.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-muted-foreground md:text-base">
                  {project.year} / {project.category} / {project.linesOfCode} lines of code
                </p>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-foreground/85 md:text-lg">
                  {project.description}
                </p>
                <p className="mt-4 text-sm text-muted-foreground">{project.technologies.slice(0, 5).join(', ')}</p>
                <div className="mt-auto flex flex-wrap gap-x-7 pt-5 text-base">
                  <span aria-hidden="true" className="inline-flex min-h-11 items-center">
                    See the project ↗
                  </span>
                  {repository && (
                    <a
                      href={repository.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${project.title} source code on GitHub`}
                      className="simple-link relative z-10 inline-flex min-h-11 items-center">
                      Source ↗
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
