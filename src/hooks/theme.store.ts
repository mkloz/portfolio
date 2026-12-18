import { useLayoutEffect } from 'react';

export enum Theme {
  LIGHT = 'light',
  DARK = 'dark'
}

// The simple version follows the motion version, which is dark only.
export const useTheme = () => ({ theme: Theme.DARK, isDark: true, isLight: false });

/** Marks the document dark once at the application root. */
export const useThemeSync = () => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = Theme.DARK;
    root.classList.remove(Theme.LIGHT);
    root.classList.add(Theme.DARK);
  }, []);
};
