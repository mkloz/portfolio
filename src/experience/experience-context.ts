import { createContext } from 'react';

interface ExperienceSwitchState {
  label: 'Simple view' | 'Cinematic view';
  onSwitch: () => void;
  pressed?: boolean;
}

export const ExperienceSwitchContext = createContext<ExperienceSwitchState | undefined>(undefined);

export const SkipIntroContext = createContext(false);

/** True on the pages both versions share while the visitor has the animated version. */
export const MotionContext = createContext(false);
