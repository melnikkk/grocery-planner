import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { lightDelays } from '@/features/theme/light-delays';
import { ThemeContext } from '@/features/theme/theme-context';
import {
  readThemePreference,
  saveThemePreference,
  watchThemePreference,
} from '@/features/theme/theme-preference';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { applyTheme } from './apply-theme';

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [preference, setPreference] = useState(readThemePreference);
  const phoneTheme = useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light';
  const reducesMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const chosenTheme = preference === 'system' ? phoneTheme : preference;
  const [shownTheme, setShownTheme] = useState(chosenTheme);

  useEffect(() => watchThemePreference(setPreference), []);

  useEffect(() => {
    if (shownTheme === chosenTheme) {
      return undefined;
    }
    const timer = setTimeout(
      () => {
        setShownTheme(chosenTheme);
      },
      reducesMotion ? 0 : lightDelays[chosenTheme],
    );
    return () => {
      clearTimeout(timer);
    };
  }, [chosenTheme, shownTheme, reducesMotion]);

  useLayoutEffect(() => {
    applyTheme(shownTheme);
  }, [shownTheme]);

  const state = useMemo(
    () => ({
      preference,
      setPreference: (next: typeof preference): void => {
        setPreference(next);
        saveThemePreference(next);
      },
      chosenTheme,
      shownTheme,
    }),
    [preference, chosenTheme, shownTheme],
  );

  return <ThemeContext value={state}>{children}</ThemeContext>;
};
