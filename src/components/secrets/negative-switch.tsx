import './controls.css';

import { RollText } from '@/components/motion/roll-text';
import { cn } from '@/lib/utils';

import { negative, pressPoint } from './switches';

/** The copyright line. Pressed, it turns the site to its negative and back. */
export const NegativeSwitch = ({ line, className }: { line: string; className?: string }) => {
  const on = negative.use();
  return (
    <button
      type="button"
      data-secret="negative"
      className={cn('quiet-control', className)}
      aria-label={`${line}. Show the site as a negative`}
      aria-pressed={on}
      data-hint={on ? 'Print' : 'Develop'}
      data-hint-key="negative"
      onClick={(event) => {
        const from = pressPoint(event);
        void import('./negative').then(({ toggleNegative }) => toggleNegative(from));
      }}>
      <RollText text={line} hover />
    </button>
  );
};
