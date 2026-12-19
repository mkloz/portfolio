import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Link } from '@/components/common/link';
import { RollText } from '@/components/motion/roll-text';
import { projectSummaries } from '@/data/project-summaries';

export const NotFound = () => {
  const navigate = useNavigate();
  const projects = projectSummaries.slice(0, 3);
  const goBack = () => {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate('/#hero');
  };

  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="mx-auto flex min-h-svh max-w-[100rem] flex-col px-5 py-7 md:px-8 lg:px-12">
        <div className="flex items-center justify-between border-b border-white/25 pb-5 text-sm text-muted-foreground">
          <span>Mykhailo Kloz</span>
          <span>404</span>
        </div>

        <div className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h1 className="font-display text-[clamp(6rem,19vw,16rem)] uppercase leading-[0.85]">
              Wrong
              <br />
              turn.
            </h1>
            <p className="mt-8 max-w-lg text-xl font-medium leading-relaxed text-white/65">
              This page doesn&apos;t exist.
            </p>
          </div>

          <div className="border-y border-white/25 lg:col-span-4">
            {projects.map((project) => (
              <Link
                key={project.slug}
                to={`/projects/${project.slug}`}
                unstyled
                className="group grid min-h-20 grid-cols-[1fr_auto] items-center gap-3 border-b border-white/25 last:border-b-0">
                <span className="font-display text-3xl uppercase leading-none">
                  <RollText text={project.title} hover />
                </span>
                <ArrowUpRight
                  className="size-5 transition-transform duration-200 group-hover:rotate-45"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-5 border-t border-white/25 pt-5">
          <button
            onClick={() => navigate('/#projects')}
            className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap font-bold">
            <RollText text="See all projects" hover /> <ArrowUpRight aria-hidden="true" />
          </button>
          <button
            onClick={goBack}
            className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap text-white/65 hover:text-white">
            <ArrowLeft aria-hidden="true" /> <RollText text="Go back" hover />
          </button>
        </div>
      </div>
    </main>
  );
};
