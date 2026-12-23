import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { Link } from '@/components/common/link';
import { RollText } from '@/components/motion/roll-text';
import { ME } from '@/data/me';
import { cn } from '@/lib/utils';

const MENU = [
  ['Projects', '/#projects'],
  ['GitHub', ME.social.github],
  ['Get in touch', `mailto:${ME.contact.email}`]
] as const;

/** The site's menu, as the film's opening sets it. A phone has room for the two that matter there. */
export function SiteMenu({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <nav
      aria-label="Primary navigation"
      className={cn('flex gap-4 text-sm sm:gap-7 sm:text-base md:gap-9 md:text-lg', className)}>
      {MENU.map(([label, to]) => (
        <Link
          key={label}
          to={to}
          unstyled
          className={cn(
            'group flex min-h-11 items-center gap-1.5 whitespace-nowrap',
            label === 'GitHub' && 'max-sm:hidden',
            label === 'Projects' && 'max-[22rem]:hidden'
          )}>
          <RollText text={label} hover />
          <ArrowUpRight
            className="size-[0.9em] transition-transform max-sm:hidden duration-300 group-hover:rotate-45 group-focus-visible:rotate-45 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </Link>
      ))}
      {children}
    </nav>
  );
}

/** The top of every page but home: the name, which leads home, and the menu, over one line in the page's columns. */
export function PageHeader() {
  return (
    <header className="page-header flex min-h-16 items-center justify-between gap-6 border-b border-rule md:min-h-20">
      <Link
        to="/#hero"
        unstyled
        aria-label={`${ME.name}, home`}
        className="flex min-h-11 items-center whitespace-nowrap font-display text-xl uppercase leading-none tracking-[0.01em] md:text-[1.625rem]">
        <RollText text={ME.name} hover />
      </Link>
      <SiteMenu />
    </header>
  );
}
