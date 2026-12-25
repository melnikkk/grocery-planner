import type { Menu } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { QueryContent } from '@/shared/ui/query-content';
import { formatDateRange } from '../calendar-days';
import { MenuViewLinks } from './menu-view-links';

interface MenuViewProps {
  menuId: string;
  menu: UseQueryResult<Menu>;
  missing: boolean;
  children: (menu: Menu) => ReactNode;
}

export const MenuView = ({ menuId, menu, missing, children }: MenuViewProps) => {
  const loadedTitle = menu.data === undefined ? 'Menu' : formatDateRange(menu.data);
  const title = missing ? 'Menu not found' : loadedTitle;
  usePageTitle(title);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link to="/menus" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Back to menus
      </Link>
      <h1 className="text-2xl font-semibold break-words">{title}</h1>
      {missing ? (
        <p role="alert">This menu does not exist.</p>
      ) : (
        <>
          <MenuViewLinks menuId={menuId} />
          <QueryContent query={menu} name="menu">
            {children}
          </QueryContent>
        </>
      )}
    </main>
  );
};
