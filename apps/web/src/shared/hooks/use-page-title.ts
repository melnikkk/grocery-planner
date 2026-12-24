import { useEffect } from 'react';

const appName = 'Grocery Planner';

export const usePageTitle = (title: string): void => {
  useEffect(() => {
    document.title = `${title} | ${appName}`;
    return () => {
      document.title = appName;
    };
  }, [title]);
};
