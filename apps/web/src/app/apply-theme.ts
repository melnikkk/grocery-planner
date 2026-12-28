import type { Theme } from '@/features/theme/theme-preference';

export const applyTheme = (theme: Theme): void => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
};
