import { useContext } from 'react';

import { cn } from '@/lib/utils';

import { ExperienceSwitchContext } from './experience-context';

export const ExperienceSwitch = ({ className }: { className?: string }) => {
  const control = useContext(ExperienceSwitchContext);
  if (!control) return null;

  return (
    <button
      type="button"
      data-testid="cinematic-switch"
      aria-pressed={control.pressed}
      onClick={control.onSwitch}
      className={cn(
        'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current',
        className
      )}>
      <span>{control.label}</span>
    </button>
  );
};
