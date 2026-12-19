import { type CSSProperties, memo } from 'react';

import { cn } from '@/lib/utils';

/**
 * Text split into letters for the letter roll that both versions' links and buttons share. The letters are drawn from
 * an attribute and hidden from assistive technology; the text itself is a whole copy over them, unseen, which is what
 * assistive technology reads, what a selection highlights as one block, and what a copy gives as written. Memoised: a
 * parent re-renders as a skill opens or Copy turns to Copied, while its labels' letters stay the same.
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
    <span className={cn('roll', className)} data-roll-hover={hover ? '' : undefined}>
      {Array.from(text, (letter, i) => (
        <span
          className="roll-ch"
          key={i}
          data-piece={letter}
          aria-hidden="true"
          style={{ '--i': i } as CSSProperties}
        />
      ))}
      <span className="selection-copy">{text}</span>
    </span>
  );
});
