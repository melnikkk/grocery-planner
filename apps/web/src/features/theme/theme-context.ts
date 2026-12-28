import { createContext, useContext } from 'react';
import type { Theme, ThemePreference } from './theme-preference';

interface ThemeState {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  // Changes at once, and with it the door of the fridge.
  chosenTheme: Theme;
  // Follows when the light of the fridge changes, and with it the colors of the app.
  shownTheme: Theme;
}

export const ThemeContext = createContext<ThemeState | null>(null);

export const useTheme = (): ThemeState => {
  const state = useContext(ThemeContext);
  if (state === null) {
    throw new Error('useTheme needs a ThemeProvider above it');
  }
  return state;
};
