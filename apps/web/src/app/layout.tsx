import { NavLink, Outlet } from 'react-router';
import { cn } from '@/shared/ui/utils';

const tabs = [
  { to: '/menus', label: 'Menus' },
  { to: '/shopping', label: 'Shopping' },
  { to: '/recipes', label: 'Recipes' },
  { to: '/products', label: 'Products' },
] as const;

export const Layout = () => (
  <div className="min-h-dvh pb-[calc(4rem+env(safe-area-inset-bottom))]">
    <Outlet />
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-xl">
        {tabs.map((tab) => (
          <li key={tab.to} className="flex-1">
            <NavLink
              to={tab.to}
              className={({ isActive }) =>
                cn(
                  'flex h-16 items-center justify-center border-t-4 border-transparent text-sm outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground',
                  isActive
                    ? 'border-foreground font-bold underline underline-offset-4'
                    : 'text-muted-foreground',
                )
              }
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  </div>
);
