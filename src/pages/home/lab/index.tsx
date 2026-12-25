import { ArrowUpRight, Plus } from 'lucide-react';
import { type CSSProperties, useState } from 'react';

import backend from '@/assets/build/backend.webp';
import backendOn from '@/assets/build/backend-on.webp';
import data from '@/assets/build/data.webp';
import dataOn from '@/assets/build/data-on.webp';
import deployment from '@/assets/build/deployment.webp';
import deploymentOn from '@/assets/build/deployment-on.webp';
import screen from '@/assets/build/interface.webp';
import screenOn from '@/assets/build/interface-on.webp';
import { Link } from '@/components/common/link';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { RollText } from '@/components/motion/roll-text';
import { getProjectAccent } from '@/lib/project-accent';

const STAGES = [
  {
    label: 'Data',
    detail: '127 tables, 295 relations',
    tools: 'PostgreSQL, Prisma',
    insight: 'Each GroupMember row links one person to one group.',
    board: [data, dataOn]
  },
  {
    label: 'Backend',
    detail: '28 modules, 287 routes',
    tools: 'NestJS, Socket.IO',
    insight: 'Six people make 15 pairs. I score each pair once and reuse the scores.',
    board: [backend, backendOn]
  },
  {
    label: 'Interface',
    detail: 'From a wireframe to the live app',
    tools: 'React, Vite, Tailwind',
    insight: 'I put the activity first so you can pick a plan before browsing profiles.',
    board: [screen, screenOn]
  },
  {
    label: 'Deployment',
    detail: '7 checks, 3,116 tests',
    tools: 'GitHub Actions, Oracle Cloud, Cloudflare Pages',
    insight: 'The app runs on Cloudflare Pages. The API runs on Oracle Cloud.',
    board: [deployment, deploymentOn]
  }
] as const;

interface StageProps {
  stage: (typeof STAGES)[number];
  open: boolean;
  onToggle: () => void;
}

/** A stage of the build, as a board of the film's stack: dark, until it is pointed at, focused or opened. */
const Stage = ({ stage: { label, detail, tools, insight, board }, open, onToggle }: StageProps) => {
  const [looked, setLooked] = useState(false);
  const id = `build-${label.toLowerCase()}`;

  return (
    <li
      data-open={open}
      data-looked={looked || open}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setLooked(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !event.currentTarget.querySelector(':focus-visible')) setLooked(false);
      }}
      className="grid min-w-0 grid-cols-[1fr_42%] items-center gap-x-3 gap-y-2 py-5 sm:flex sm:flex-col sm:items-stretch sm:gap-y-0 sm:px-[clamp(1rem,1.7vw,2rem)] sm:py-6 xl:py-8">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) setLooked(true);
          }}
          onBlur={(event) => {
            if (!event.currentTarget.closest('li')?.matches(':hover')) setLooked(false);
          }}
          onClick={onToggle}
          className="relative flex w-full items-center gap-2.5 text-lg font-semibold leading-tight after:absolute after:inset-x-0 after:-inset-y-3 tracking-tight sm:text-xl xl:text-2xl">
          {label}
          <Plus aria-hidden className="ml-auto size-4 sm:size-5" />
        </button>
      </h3>
      <span
        aria-hidden
        className="build-board col-start-2 row-span-2 row-start-1 mx-auto w-full max-w-64 sm:-mx-[clamp(0.5rem,1.1vw,1.375rem)] sm:my-6 sm:w-auto sm:max-w-none xl:my-8">
        {board.map((picture) => (
          <img key={picture} src={picture} width={920} height={567} alt="" loading="lazy" decoding="async" />
        ))}
      </span>
      <div className="build-caption grid text-sm leading-snug xl:text-base">
        <div aria-hidden={open} className="col-start-1 row-start-1 aria-hidden:invisible">
          <p className="text-balance font-medium">{detail}</p>
          <p className="mt-1 text-balance text-xs text-muted-foreground sm:text-sm">{tools}</p>
        </div>
        <p id={id} aria-hidden={!open} className="col-start-1 row-start-1 text-pretty aria-hidden:invisible">
          {insight}
        </p>
      </div>
    </li>
  );
};

export const Lab = () => {
  const [openStage, setOpenStage] = useState<string | null>(null);

  return (
    <section
      id="lab"
      aria-labelledby="lab-title"
      style={{ '--own': getProjectAccent('findafew') } as CSSProperties}
      className="section-rule">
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
          {STAGES.map((stage) => (
            <Stage
              key={stage.label}
              stage={stage}
              open={openStage === stage.label}
              onToggle={() => setOpenStage(openStage === stage.label ? null : stage.label)}
            />
          ))}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 md:pt-5">
          <a
            href="https://findafew.today"
            target="_blank"
            rel="noopener"
            className="own-link inline-flex min-h-12 items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:text-foreground sm:text-base">
            <RollText text="findafew.today" hover />
            <ArrowUpRight aria-hidden size={16} />
          </a>
          <Link
            to="/projects/findafew"
            className="project-open group inline-flex min-h-12 items-center gap-2 whitespace-nowrap text-sm font-medium sm:text-lg">
            <RollText text="How I built Findafew" hover />
            <ProjectArrow className="size-8 sm:size-9" />
          </Link>
        </div>
      </div>
    </section>
  );
};
