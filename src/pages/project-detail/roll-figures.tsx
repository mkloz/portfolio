import { type CSSProperties, useContext, useLayoutEffect, useRef } from 'react';

import { whenOpen } from '@/components/motion/when-open';
import { MotionContext } from '@/experience/experience-context';

const DIGITS = Array.from('0123456789');

/**
 * A fact with figures in it. In the animated version the figures roll into place once, like the film's odometer, as
 * the page opens; each wheel stands over the figure it lands on, so the line is as wide as plain text from the start.
 */
export function RollFigures({ text, after = 0 }: { text: string; after?: number }) {
  const motion = useContext(MotionContext);
  const root = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    let frame = 0;
    // The wheels must be drawn at nought once, or there is nothing to roll from.
    const cancel = whenOpen(node, () => {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          node.dataset.rolled = '';
        });
      });
    });
    return () => {
      cancel();
      cancelAnimationFrame(frame);
    };
  }, [motion, text]);

  if (!motion || !/\d/.test(text)) return text;
  return (
    <span ref={root} className="figures" style={{ '--after': `${after}ms` } as CSSProperties}>
      {Array.from(text, (character, i) =>
        DIGITS.includes(character) ? (
          // The line is one text that never changes order.
          // eslint-disable-next-line @eslint-react/no-array-index-key
          <span key={i} className="figure" aria-hidden="true">
            <span data-piece={character} />
            <span className="figure-wheel" style={{ '--to': Number(character), '--i': i } as CSSProperties}>
              {DIGITS.map((digit) => (
                <span key={digit} data-piece={digit} />
              ))}
            </span>
          </span>
        ) : (
          // eslint-disable-next-line @eslint-react/no-array-index-key
          <span key={i} data-piece={character} aria-hidden="true" />
        )
      )}
      <span className="selection-copy">{text}</span>
    </span>
  );
}
