import { Link } from '@/components/common/link';
import { accessibleProcess } from '@/data/cinematic/home-copy';

// The motion version opens on Findafew being built, stage by stage. Here the same stages are read, not watched.
const STAGES = accessibleProcess.paragraphs.slice(0, 4).map((paragraph) => {
  const [name, ...rest] = paragraph.split(': ');
  const text = rest.join(': ');
  return { name, text: text.charAt(0).toUpperCase() + text.slice(1) };
});

export const Build = () => (
  <section id="build" aria-labelledby="build-title" className="content-shell px-5 py-20 md:px-8 md:py-32 lg:px-12">
    <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
      <h2 id="build-title" className="section-type lg:col-span-7">
        The build
      </h2>
      <p className="max-w-xl text-lg leading-relaxed text-muted-foreground lg:col-span-5">
        Findafew, from a table to a live app at{' '}
        <a href="https://findafew.today" target="_blank" rel="noopener" className="simple-link text-foreground">
          findafew.today ↗
        </a>
      </p>
    </div>

    <ol className="mt-12 border-t border-current/20 md:mt-16">
      {STAGES.map((stage) => (
        <li
          key={stage.name}
          className="grid gap-3 border-b border-current/20 py-7 md:grid-cols-12 md:gap-10 md:py-9">
          <h3 className="simple-stage md:col-span-4 lg:col-span-3">{stage.name}</h3>
          <p className="max-w-3xl text-base leading-relaxed text-foreground/80 md:col-span-8 md:text-lg lg:col-span-9">
            {stage.text}
          </p>
        </li>
      ))}
    </ol>

    <Link
      to="/projects/findafew"
      unstyled
      className="simple-link mt-8 inline-flex min-h-11 items-center text-lg md:mt-10">
      How I built Findafew ↗
    </Link>
  </section>
);
