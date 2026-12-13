import { cn } from '@/lib/utils';

export const ProjectSignalRail = ({
  items,
  label,
  reverse = false,
  duration = 42
}: {
  items: { label: string; color: string }[];
  label: string;
  reverse?: boolean;
  duration?: number;
}) => (
  <div
    className="signal-rail-wrap overflow-hidden border-y border-background/20 bg-foreground py-3 text-background"
    role="group"
    aria-label={`${label}: ${items.map((item) => item.label).join(', ')}`}
    tabIndex={0}>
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
            <span key={`${copy}-${item.label}`} className="flex items-center gap-7">
              {item.label}
              <span className="size-1.5 rounded-full" style={{ backgroundColor: item.color }} />
            </span>
          ))}
        </span>
      ))}
    </div>
  </div>
);
