import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { cn } from '@/lib/utils';

type NavigatorItem = {
  id: string;
  label: string;
  /** The mark's colour; the foreground when left out. */
  color?: string;
};

export const SectionNavigator = ({ items, className }: { items: NavigatorItem[]; className?: string }) => {
  const navigate = useNavigate();
  const { search, hash, state } = useLocation();
  const [activeId, setActiveId] = useState(items[0]?.id ?? '');
  const [availableIds, setAvailableIds] = useState(() => new Set(items.map(({ id }) => id)));

  useEffect(() => {
    const sections = items
      .map(({ id }) => document.getElementById(id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length) return;
    // Which sections exist is only known once the page is in the DOM.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAvailableIds(new Set(sections.map(({ id }) => id)));
    let frame = 0;
    const updateActiveSection = () => {
      frame = 0;
      const readingLine = window.innerHeight * 0.34;
      const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      let current = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= readingLine) current = section;
        else break;
      }
      setActiveId(atPageEnd ? sections[sections.length - 1].id : current.id);
    };
    const queueUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queueUpdate);
      window.removeEventListener('resize', queueUpdate);
    };
  }, [items]);

  const visibleItems = items.filter((item) => availableIds.has(item.id));
  const goToSection = (id: string) => {
    if (hash !== '#' + id) {
      void navigate({ search, hash: '#' + id }, { replace: true, state, preventScrollReset: true });
      return;
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <nav
      aria-label="On this page"
      className={cn(
        'group/sections fixed right-2 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end xl:flex 2xl:right-8',
        className
      )}>
      {visibleItems.map((item) => {
        const active = activeId === item.id;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={active ? 'location' : undefined}
            data-signal
            data-signal-color={item.color}
            className="group/section flex size-8 items-center justify-end px-1"
            onClick={(event) => {
              event.preventDefault();
              goToSection(item.id);
            }}>
            <span
              data-glass="word"
              className="section-navigator-label pointer-events-none absolute right-full translate-x-1.5 whitespace-nowrap bg-background px-1.5 py-0.5 text-xs font-medium text-foreground opacity-0 transition-[opacity,transform] duration-200">
              {item.label}
            </span>
            <span
              className="section-navigator-mark block h-1.5 w-1.5 origin-right bg-foreground transition-[width,height] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-aria-[current]/section:w-6"
              style={item.color ? { backgroundColor: item.color } : undefined}
              aria-hidden="true"
            />
          </a>
        );
      })}
    </nav>
  );
};
