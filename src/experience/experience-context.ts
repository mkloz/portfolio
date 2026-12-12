import { createContext } from 'react';

interface ExperienceSwitchState {
  label: 'Simple version' | 'Animated version';
  onSwitch: () => void;
  pressed?: boolean;
}

export const ExperienceSwitchContext = createContext<ExperienceSwitchState | undefined>(undefined);
