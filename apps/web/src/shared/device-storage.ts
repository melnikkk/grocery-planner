// Storage can be blocked or full. Then nothing is remembered, and the app works without it.
export const readFromDevice = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const saveOnDevice = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
};

// Tells when another tab saves the value, or clears everything.
export const watchDevice = (key: string, onChange: () => void): (() => void) => {
  const handleStorage = (event: StorageEvent): void => {
    if (event.key === key || event.key === null) {
      onChange();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener('storage', handleStorage);
  };
};
