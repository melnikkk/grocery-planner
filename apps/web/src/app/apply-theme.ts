import type { Theme } from '@/features/theme/theme-preference';

// The background colors of index.css, for the browser's own bar around the page.
const browserBarColors: Readonly<Record<Theme, string>> = { light: '#FAFCFA', dark: '#101713' };

// public/theme.js does the same before the page is first drawn.
export const applyTheme = (theme: Theme): void => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', browserBarColors[theme]);
};
