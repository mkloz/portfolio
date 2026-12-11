import { createContext } from 'react';

interface ExperienceSwitchState {
  label: 'Classic version' | 'Cinematic version';
  onSwitch: () => void;
  pressed?: boolean;
}

export const ExperienceSwitchContext = createContext<ExperienceSwitchState | undefined>(undefined);
