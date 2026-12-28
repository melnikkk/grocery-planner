import { readFromDevice, saveOnDevice, watchDevice } from '@/shared/device-storage';

export type Theme = 'light' | 'dark';

// "system" follows the phone.
export type ThemePreference = Theme | 'system';

// public/theme.js reads the same key before the page is first drawn.
const key = 'theme';

export const readThemePreference = (): ThemePreference => {
  const saved = readFromDevice(key);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
};

export const saveThemePreference = (preference: ThemePreference): void => {
  saveOnDevice(key, preference);
};

export const watchThemePreference = (
  onChange: (preference: ThemePreference) => void,
): (() => void) =>
  watchDevice(key, () => {
    onChange(readThemePreference());
  });
