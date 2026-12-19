import { House } from 'lucide-react';

import { Link } from '@/components/common/link';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export const ProjectHeader = () => {
  // It rests in the hero's top row and stays there; nothing moves with the scroll.
  return (
    <>
      <div className="reactive-header-control fixed left-5 top-[2.4375rem] z-50 md:left-8 lg:left-12">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Link
                to="/#hero"
                unstyled
                aria-label="Back to portfolio"
                data-signal
                data-signal-color="#f2f2f2"
                className="floating-header-button flex size-11 items-center justify-center rounded-full">
                <House className="size-[1.125rem]" aria-hidden="true" />
              </Link>
            </span>
          </TooltipTrigger>
          <TooltipContent
            side="bottom"
            sideOffset={8}
            className="rounded-none border border-[#f2f2f2]/35 bg-[#0b0b0b] px-2.5 py-2 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-[#f2f2f2] shadow-none [&_.tooltip-arrow]:bg-[#0b0b0b] [&_.tooltip-arrow]:fill-[#0b0b0b]">
            Back to portfolio
          </TooltipContent>
        </Tooltip>
      </div>
    </>
  );
};
