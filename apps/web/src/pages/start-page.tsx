import { Navigate } from 'react-router';
import { useMenus } from '@/features/menus/queries';
import { QueryContent } from '@/shared/ui/query-content';

export const StartPage = () => {
  const menus = useMenus();

  return (
    <main className="mx-auto max-w-xl p-6">
      <QueryContent query={menus} name="menus">
        {(loaded) => {
          // Menus can overlap. The latest start date comes first, so that menu opens.
          const current = loaded.find((menu) => menu.current);
          return (
            <Navigate to={current === undefined ? '/household' : `/menus/${current.id}`} replace />
          );
        }}
      </QueryContent>
    </main>
  );
};
