import { createContext } from 'react';

interface ExperienceSwitchState {
  label: 'View without motion' | 'View with motion';
  onSwitch: () => void;
  pressed?: boolean;
}

export const ExperienceSwitchContext = createContext<ExperienceSwitchState | undefined>(undefined);
