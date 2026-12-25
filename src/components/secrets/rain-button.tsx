import './controls.css';

import type { ButtonHTMLAttributes } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { cn } from '@/lib/utils';

import { pressPoint } from './switches';

interface RainButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onClick'> {
  readonly city: string;
}

/** The city, wherever a page names it. Pressing it brings the city's weather; pressing it again brings more. */
export const RainButton = ({ city, className, children, ...props }: RainButtonProps) => (
  <button
    type="button"
    className={cn('quiet-control', className)}
    data-secret="rain"
    onClick={(event) => {
      const at = pressPoint(event);
      void import('./rain').then(({ makeItRain }) => makeItRain(at));
    }}
    {...props}>
    {children ?? <RollText text={city} hover />}
  </button>
);
