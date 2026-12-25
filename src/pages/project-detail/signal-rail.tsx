import { useEffect, useEffectEvent, useRef } from 'react';

import { learnHint } from '@/lib/hints';
import { cn } from '@/lib/utils';

import { driveRail } from './rail-throw';

/**
 * The project's tools, running by. The ones in the group chosen above are lit; a click on any tool chooses its group.
 */
export const ProjectSignalRail = ({
  items,
  label,
  lit,
  onPick,
  reverse = false,
  duration = 42
}: {
  items: { label: string; group: string }[];
  label: string;
  /** The group whose tools are lit. */
  lit: string;
  onPick: (tool: string, group: string) => void;
  reverse?: boolean;
  duration?: number;
}) => {
  const wrap = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const thrown = useEffectEvent(() => {
    dragged.current = true;
    learnHint('rail');
  });

  useEffect(() => {
    if (!wrap.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return driveRail(wrap.current, reverse, () => thrown());
  }, [reverse]);

  return (
    <div
      ref={wrap}
      className="signal-rail-wrap tool-rail border-b border-rule-soft text-foreground"
      role="group"
      aria-label={`${label}: ${items.map((item) => item.label).join(', ')}`}
      tabIndex={0}
      data-carries
      data-hint="Throw it"
      data-hint-key="rail"
      onPointerDown={() => {
        dragged.current = false;
      }}
      onClick={(event) => {
        // The end of a throw is not a click.
        if (dragged.current) return;
        const tool = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tool]') : null;
        if (tool?.dataset.tool && tool.dataset.group) onPick(tool.dataset.tool, tool.dataset.group);
      }}>
      <div
        className={cn(
          'signal-rail flex w-max whitespace-nowrap font-mono text-xs font-semibold uppercase tracking-[0.12em] md:text-sm',
          reverse && 'signal-rail-reverse'
        )}
        style={{ animationDuration: `${duration}s` }}
        aria-hidden="true">
        {[0, 1].map((copy) => (
          <span key={copy} className="flex shrink-0 items-center gap-7 pr-7">
            {items.map((item) => (
              <span
                key={`${copy}-${item.label}`}
                className="tool-rail-item flex items-center gap-7"
                data-lit={item.group === lit}>
                <span
                  className="tool-rail-name"
                  data-tool={item.label}
                  data-group={item.group}
                  data-hover
                  data-glass="word">
                  {item.label}
                </span>
                <span className="tool-rail-dot size-1.5 rounded-full" />
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
};
