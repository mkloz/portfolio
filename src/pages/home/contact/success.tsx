import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/components/common/link';
import { PageHeader } from '@/components/common/page-header';
import { RollText } from '@/components/motion/roll-text';
import { StepTitle } from '@/components/motion/step-title';

const Success = () => {
  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="content-shell flex min-h-svh flex-col px-5 pb-7 pt-2 md:px-8 md:pb-10 md:pt-3 lg:px-12">
        <PageHeader />

        <section className="grid flex-1 content-center gap-12 py-16 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="font-display text-[clamp(5.5rem,17vw,15rem)] uppercase leading-[0.92]">
              <StepTitle text="Thank" />
              <br />
              <StepTitle text="you." />
            </h1>
          </div>

          <div className="border-t border-white/25 pt-6 lg:col-span-4">
            <p className="max-w-md text-lg font-semibold leading-relaxed text-white/75">
              I&apos;ll get back to you soon.
            </p>
            <div className="mt-8 grid border-y border-white/25">
              <Link
                to="/#hero"
                unstyled
                className="group flex min-h-16 items-center justify-between gap-5 border-b border-white/25 py-3 font-bold">
                <RollText text="Return home" hover />
                <ArrowUpRight
                  className="size-5 transition-transform duration-200 group-hover:rotate-45 group-focus-visible:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to="/#projects"
                unstyled
                className="group flex min-h-16 items-center justify-between gap-5 py-3 font-bold text-white/70 transition-colors hover:text-white focus-visible:text-white">
                <RollText text="Review selected work" hover />
                <ArrowUpRight
                  className="size-5 transition-transform duration-200 group-hover:rotate-45 group-focus-visible:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Success;
