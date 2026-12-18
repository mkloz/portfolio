import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/components/common/link';

const Success = () => {
  return (
    <main className="min-h-svh">
      <div className="content-shell flex min-h-svh flex-col px-5 py-7 md:px-8 md:py-10 lg:px-12">
        <header className="flex items-center justify-between border-b border-white/20 pb-5 text-sm">
          <Link to="/" unstyled className="simple-link">
            ← Mykhailo Kloz
          </Link>
          <span className="text-muted-foreground">Message received</span>
        </header>

        <section className="grid flex-1 content-center gap-12 py-16 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="font-display text-[clamp(4.5rem,14vw,12rem)] uppercase leading-[0.86]">
              Thank
              <br />
              you
            </h1>
          </div>

          <div className="border-t border-white/20 pt-6 lg:col-span-4">
            <p className="max-w-md text-lg leading-relaxed text-foreground/80">
              Your message arrived. I&apos;ll read it and get back to you as soon as I can.
            </p>
            <div className="mt-8 grid border-y border-white/20">
              <Link
                to="/#hero"
                unstyled
                className="group flex min-h-16 items-center justify-between gap-5 border-b border-white/20 py-3">
                Return home
                <ArrowUpRight
                  className="size-5 transition-transform duration-200 group-hover:rotate-45 group-focus-visible:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to="/#projects"
                unstyled
                className="group flex min-h-16 items-center justify-between gap-5 py-3 text-white/70 transition-colors hover:text-white focus-visible:text-white">
                Review selected work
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
