import { type CSSProperties, memo } from 'react';

import { cn } from '@/lib/utils';

/**
 * Text split into letters for the animated version's letter rolls. The letters are hidden from assistive
 * technology, so the element that holds them must carry the same text as its accessible name (an
 * `aria-label`, or a heading's own label). The visible text content stays the text itself. Memoised: a parent
 * re-renders as a skill opens or Copy turns to Copied, while its labels' letters stay the same.
 */
export const RollText = memo(function RollText({
  text,
  hover = false,
  className
}: {
  text: string;
  hover?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('roll', className)} data-roll-hover={hover ? '' : undefined} aria-hidden="true">
      {Array.from(text, (letter, i) => (
        <span className="roll-ch" key={i} style={{ '--i': i } as CSSProperties}>
          {letter}
        </span>
      ))}
    </span>
  );
});
