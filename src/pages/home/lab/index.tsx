import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/components/common/link';
import { RollText } from '@/components/motion/roll-text';

// Findafew's build, stage by stage: the motion version's build section, read instead of watched. Every figure is
// from its accessible description in data/cinematic/home-copy.
const STAGES = [
  {
    label: 'Data',
    headline: '127 tables, 295 relations.',
    tools: 'PostgreSQL, Prisma'
  },
  {
    label: 'Backend',
    headline: '28 modules, 287 routes.',
    tools: 'NestJS, Socket.IO'
  },
  {
    label: 'Interface',
    headline: 'Wireframe to the real screen.',
    tools: 'React, Vite, Tailwind'
  },
  {
    label: 'Ship',
    headline: '3,116 tests in all.',
    tools: 'GitHub Actions, Oracle Cloud, Cloudflare Pages'
  }
] as const;

const STACK = [
  'PostgreSQL',
  'Prisma',
  'NestJS',
  'Socket.IO',
  'React',
  'Vite',
  'TanStack Router',
  'TanStack Query',
  'Zustand',
  'Tailwind',
  'GitHub Actions',
  'Oracle Cloud',
  'Cloudflare Pages'
] as const;

const FIGURES = [
  '127 tables',
  '295 relations',
  '28 modules',
  '287 routes',
  '1,275 pairs',
  'Beam width 2,048',
  '7 gates',
  '3,116 tests'
] as const;

const Rail = ({ items, reverse = false }: { items: readonly string[]; reverse?: boolean }) => (
  <div className="border-y border-current/15 py-3" aria-hidden="true">
    <div
      className={`signal-rail flex w-max whitespace-nowrap font-mono text-sm font-medium uppercase tracking-[0.12em] text-foreground/70 ${reverse ? 'signal-rail-reverse' : ''}`}>
      {[0, 1].map((copy) => (
        <span key={copy} className="flex shrink-0 items-center gap-7 pr-7">
          {items.map((item) => (
            <span key={`${copy}-${item}`} className="flex items-center gap-7">
              {item}
              <span className="size-1 rounded-full bg-current" />
            </span>
          ))}
        </span>
      ))}
    </div>
  </div>
);

export const Lab = () => (
  <section id="lab" aria-labelledby="lab-title" className="overflow-hidden border-b border-current/20">
    <Rail items={STACK} />

    <div className="content-shell px-5 py-16 md:px-8 md:py-24 lg:px-12 lg:py-28">
      <div className="grid gap-8 border-t border-current/20 pt-5 lg:grid-cols-12 lg:items-end">
        <h2 id="lab-title" className="section-type lg:col-span-7">
          The build
        </h2>
        <p className="max-w-md text-xl leading-relaxed lg:col-span-4 lg:col-start-9">
          Findafew, from a table to a live app.
        </p>
      </div>

      {/* Scrolls sideways on phones, so the keyboard can reach and scroll it too. */}
      <ol
        tabIndex={0}
        aria-label="Build stages"
        className="mobile-scroll-strip relative -mx-5 mt-8 flex snap-x snap-mandatory overflow-x-auto border-y border-current/25 px-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current md:mx-0 md:mt-10 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-4">
        {STAGES.map((stage) => (
          <li
            key={stage.label}
            data-reactive
            className="reactive-layer relative grid min-h-[15rem] w-[72vw] max-w-[18rem] shrink-0 snap-start content-between gap-7 border-r border-current/20 px-5 py-7 last:border-r-0 md:min-h-[16rem] md:w-auto md:max-w-none md:border-b md:px-7 md:[&:nth-child(2n)]:border-r-0 md:[&:nth-last-child(-n+2)]:border-b-0 lg:min-h-[17rem] lg:border-b-0 lg:border-r lg:[&:nth-child(2n):not(:last-child)]:border-r lg:last:border-r-0 lg:first:pl-0 lg:last:pr-0">
            <div>
              <p className="text-sm text-muted-foreground">{stage.label}</p>
              <h3 className="mt-5 max-w-[12ch] font-display text-3xl uppercase leading-[0.95] md:text-4xl">
                {stage.headline}
              </h3>
            </div>
            <p className="max-w-xs border-t border-current/20 pt-4 text-sm leading-relaxed text-foreground/85">
              {stage.tools}
            </p>
          </li>
        ))}
      </ol>

      <div className="grid gap-5 border-b border-current/25 py-6 md:grid-cols-[1fr_auto] md:items-center md:py-7">
        <p className="max-w-3xl font-display text-2xl uppercase leading-tight md:text-4xl">
          Live at{' '}
          <a href="https://findafew.today" target="_blank" rel="noopener" className="reactive-link">
            <RollText text="findafew.today" hover />
          </a>
        </p>
        <Link
          to="/projects/findafew"
          unstyled
          className="reactive-link group inline-flex min-h-12 shrink-0 items-center gap-2 justify-self-start whitespace-nowrap border-b border-current/50 font-medium hover:border-current">
          <RollText text="How I built Findafew" hover />
          <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:rotate-45" aria-hidden="true" />
        </Link>
      </div>
    </div>

    <Rail items={FIGURES} reverse />
  </section>
);
