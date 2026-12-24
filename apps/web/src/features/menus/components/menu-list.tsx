import type { MenuSummary } from '@grocery-planner/shared';
import { Link } from 'react-router';
import { formatDateRange } from '../format-date-range';

export const MenuList = ({ menus }: { menus: ReadonlyArray<MenuSummary> }) => {
  if (menus.length === 0) {
    return (
      <p className="text-muted-foreground">
        No menus yet. Add one to choose what to cook for a period.
      </p>
    );
  }
  return (
    <ul className="divide-y border-y">
      {menus.map((menu) => (
        <li key={menu.id}>
          <Link
            to={`/menus/${menu.id}`}
            className="flex min-h-14 items-center py-2 font-medium underline-offset-4 hover:underline"
          >
            {formatDateRange(menu)}
          </Link>
        </li>
      ))}
    </ul>
  );
};
