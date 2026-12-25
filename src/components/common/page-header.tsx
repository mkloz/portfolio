import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { type ReactNode, useContext } from 'react';
import { useNavigate } from 'react-router-dom';

import { Link } from '@/components/common/link';
import { RollText } from '@/components/motion/roll-text';
import { ME } from '@/data/me';
import { MotionContext } from '@/experience/experience-context';
import { isPlainClick } from '@/lib/plain-click';
import { cn } from '@/lib/utils';
import { dipToBlack } from '@/lib/view-transition';

const MENU = [
  ['Projects', '/#projects'],
  ['GitHub', ME.social.github],
  // Where the address, the phone and the rest are: a link to the address alone does nothing without a mail program.
  ['Get in touch', '/#contact']
] as const;
const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** The site's menu, as the film's opening sets it. A phone has room for the two that matter there. */
export function SiteMenu({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <nav
      aria-label="Primary navigation"
      data-links
      className={cn('flex gap-4 text-sm sm:gap-7 sm:text-base md:gap-9 md:text-lg', className)}>
      {MENU.map(([label, to]) => {
        const look = {
          className: cn(
            'group flex min-h-11 items-center gap-1.5 whitespace-nowrap',
            label === 'GitHub' && 'max-sm:hidden',
            label === 'Projects' && 'max-[22rem]:hidden'
          ),
          children: (
            <>
              <RollText text={label} hover />
              <ArrowUpRight
                className="size-[0.9em] transition-transform max-sm:hidden duration-300 group-hover:rotate-45 group-focus-visible:rotate-45 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </>
          )
        };
        if (to.startsWith('/')) return <Link key={label} to={to} {...look} />;
        return <a key={label} href={to} {...(to.startsWith('https:') && NEW_TAB)} {...look} />;
      })}
      {children}
    </nav>
  );
}

/** Back to the page before this one; on a page that was opened by its address, to the projects. */
function BackLink() {
  const navigate = useNavigate();
  const motion = useContext(MotionContext);
  return (
    <Link
      to="/#projects"
      onClick={(event) => {
        if (!(window.history.state?.idx > 0) || !isPlainClick(event)) return;
        event.preventDefault();
        if (!motion) {
          navigate(-1);
          return;
        }
        // The browser goes back in its own time, and the page stays black until then.
        void dipToBlack(
          () =>
            new Promise((done) => {
              window.addEventListener('popstate', () => requestAnimationFrame(() => done()), { once: true });
              navigate(-1);
            })
        );
      }}
      className="group flex min-h-11 min-w-6 items-center gap-2 whitespace-nowrap text-base md:text-lg">
      <ArrowLeft
        className="size-[1.1em] shrink-0 transition-transform duration-300 group-hover:-translate-x-1 group-focus-visible:-translate-x-1 motion-reduce:transition-none"
        aria-hidden="true"
      />
      <span className="max-sm:sr-only">
        <RollText text="Back" hover />
      </span>
    </Link>
  );
}

/** The top of every page but home: the way back, or the name, which leads home; and the menu, over one line in the
 * page's columns. */
export function PageHeader({ back = false }: { back?: boolean }) {
  return (
    <header data-reach className="flex min-h-16 items-center justify-between gap-6 border-b border-rule md:min-h-20">
      {back ? (
        <BackLink />
      ) : (
        <Link
          to="/#hero"
          aria-label={`${ME.name}, home`}
          className="flex min-h-11 items-center whitespace-nowrap font-display text-xl uppercase leading-none tracking-[0.01em] md:text-[1.625rem]">
          <RollText text={ME.name} hover />
        </Link>
      )}
      <SiteMenu />
    </header>
  );
}
