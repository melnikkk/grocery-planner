class FakeMediaQueryList extends EventTarget {
  matches = false;
}

const lists = new Map<string, FakeMediaQueryList>();

export const fakeMatchMedia = (query: string): FakeMediaQueryList => {
  const list = lists.get(query) ?? new FakeMediaQueryList();
  lists.set(query, list);
  return list;
};

const setMedia = (query: string, matches: boolean): void => {
  const list = fakeMatchMedia(query);
  list.matches = matches;
  list.dispatchEvent(new Event('change'));
};

export const setPhoneTheme = (theme: 'light' | 'dark'): void => {
  setMedia('(prefers-color-scheme: dark)', theme === 'dark');
};

export const setReducedMotion = (reduced: boolean): void => {
  setMedia('(prefers-reduced-motion: reduce)', reduced);
};

export const resetMedia = (): void => {
  lists.clear();
};
