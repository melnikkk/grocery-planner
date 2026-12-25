import { NavLink } from 'react-router';
import { cn } from '@/shared/ui/utils';

export const MenuViewLinks = ({ menuId }: { menuId: string }) => (
  <nav aria-label="Menu views">
    <ul className="flex border-b">
      {[
        { to: `/menus/${menuId}`, label: 'Dishes' },
        { to: `/menus/${menuId}/list`, label: 'Shopping list' },
      ].map(({ to, label }) => (
        <li key={to} className="flex-1">
          <NavLink
            to={to}
            end
            className={({ isActive }) =>
              cn(
                'flex min-h-11 items-center justify-center border-b-4 border-transparent outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground',
                isActive
                  ? 'border-foreground font-bold underline underline-offset-4'
                  : 'text-muted-foreground',
              )
            }
          >
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);
