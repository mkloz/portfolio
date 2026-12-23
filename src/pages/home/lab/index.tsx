import { ArrowUpRight, Plus } from 'lucide-react';
import { useState } from 'react';

import { Link } from '@/components/common/link';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { RollText } from '@/components/motion/roll-text';

import { Backend, Data, Interface, Ship } from './diagrams';

const STAGES = [
  {
    label: 'Data',
    detail: '127 tables, 295 relations',
    tools: 'PostgreSQL, Prisma',
    insight: 'Each GroupMember row links one person to one group.',
    Drawing: Data
  },
  {
    label: 'Backend',
    detail: '28 modules, 287 routes',
    tools: 'NestJS, Socket.IO',
    insight: 'Six people make 15 pairs. I score each pair once and reuse the scores.',
    Drawing: Backend
  },
  {
    label: 'Interface',
    detail: 'Wireframe to live UI',
    tools: 'React, Vite, Tailwind',
    insight: 'I put the activity first so you can pick a plan before browsing profiles.',
    Drawing: Interface
  },
  {
    label: 'Deployment',
    detail: '7 checks, 3,116 tests',
    tools: 'GitHub Actions, Oracle Cloud, Cloudflare Pages',
    insight: 'The app runs on Cloudflare Pages. The API runs on Oracle Cloud.',
    Drawing: Ship
  }
] as const;

export const Lab = () => {
  const [openStage, setOpenStage] = useState<string | null>(null);

  return (
    <section id="lab" aria-labelledby="lab-title" className="section-rule">
      <div className="content-shell px-5 py-14 md:px-8 md:py-24 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="lab-title" className="section-type">
            The build
          </h2>
          <p className="text-balance text-sm text-muted-foreground md:pb-1 md:text-base">
            Findafew, from the first table to the live app.
          </p>
        </div>

        <ol aria-label="Build stages" className="build-stages mt-6 grid sm:grid-cols-2 md:mt-10 lg:grid-cols-4">
          {STAGES.map(({ label, detail, tools, insight, Drawing }) => {
            const open = openStage === label;
            const id = `build-${label.toLowerCase()}`;
            return (
              <li
                key={label}
                data-open={open}
                className="grid min-w-0 grid-cols-[1fr_34%] items-center gap-x-3 gap-y-2 py-5 sm:flex sm:flex-col sm:items-stretch sm:gap-y-0 sm:px-[clamp(1rem,1.7vw,2rem)] sm:py-6 xl:py-8">
                <h3>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={id}
                    onClick={() => setOpenStage(open ? null : label)}
                    className="flex w-full items-center gap-2.5 text-lg font-semibold leading-tight tracking-tight sm:text-xl xl:text-2xl">
                    {label}
                    <Plus aria-hidden className="ml-auto size-4 sm:size-5" />
                  </button>
                </h3>
                <svg
                  aria-hidden
                  viewBox="0 0 240 160"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  className="build-diagram col-start-2 row-span-2 row-start-1 mx-auto w-full max-w-56 sm:my-8 sm:w-[86%] xl:my-10">
                  <Drawing />
                </svg>
                <div className="build-caption grid text-sm leading-snug xl:text-base">
                  <div aria-hidden={open} className="col-start-1 row-start-1 aria-hidden:invisible">
                    <p className="font-medium">{detail}</p>
                    <p className="mt-1 text-balance text-xs text-muted-foreground sm:text-sm">{tools}</p>
                  </div>
                  <p id={id} aria-hidden={!open} className="col-start-1 row-start-1 text-pretty aria-hidden:invisible">
                    {insight}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 md:pt-5">
          <a
            href="https://findafew.today"
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-12 items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:text-foreground sm:text-base">
            <RollText text="findafew.today" hover />
            <ArrowUpRight aria-hidden size={16} />
          </a>
          <Link
            to="/projects/findafew"
            unstyled
            className="reactive-link group inline-flex min-h-12 items-center gap-2 whitespace-nowrap text-sm font-medium sm:text-lg">
            <RollText text="How I built Findafew" hover />
            <ProjectArrow className="size-8 sm:size-9" />
          </Link>
        </div>
      </div>
    </section>
  );
};
