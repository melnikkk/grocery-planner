import type { Menu } from '@grocery-planner/shared';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { formatDateRange } from './calendar-days';

export const useMenuTitle = (menu: Menu | undefined, missing: boolean): string => {
  const loadedTitle = menu === undefined ? 'Menu' : formatDateRange(menu);
  const title = missing ? 'Menu not found' : loadedTitle;
  usePageTitle(title);
  return title;
};
