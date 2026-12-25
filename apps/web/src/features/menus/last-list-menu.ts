const key = 'last-list-menu';

// Storage can be blocked or full. Then nothing is remembered, and the app works without it.
export const readLastListMenu = (): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const writeLastListMenu = (menuId: string): void => {
  try {
    localStorage.setItem(key, menuId);
  } catch {
    return;
  }
};
