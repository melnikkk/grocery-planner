import { Link } from 'react-router';
import { MenuList } from '@/features/menus/components/menu-list';
import { useMenus } from '@/features/menus/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { buttonVariants } from '@/shared/ui/button';
import { QueryContent } from '@/shared/ui/query-content';

export const MenusPage = () => {
  usePageTitle('Menus');
  const menus = useMenus();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Menus</h1>
      <Link to="/menus/new" className={buttonVariants()}>
        Add menu
      </Link>
      <QueryContent query={menus} name="menus">
        {(loaded) => <MenuList menus={loaded} />}
      </QueryContent>
    </main>
  );
};
