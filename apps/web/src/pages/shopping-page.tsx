import { Link, Navigate } from 'react-router';
import { HouseholdLink } from '@/features/members/components/household-link';
import { readLastListMenu } from '@/features/menus/list-menu/last-list-menu';
import { menuToShop } from '@/features/menus/list-menu/menu-to-shop';
import { useMenus } from '@/features/menus/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { buttonVariants } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';
import { QueryContent } from '@/shared/ui/query-content';

export const ShoppingPage = () => {
  usePageTitle('Shopping');
  const menus = useMenus();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <PageHeader title="Shopping">
        <HouseholdLink />
      </PageHeader>
      <QueryContent query={menus} name="menus">
        {(loaded) => {
          const chosen = menuToShop(loaded, readLastListMenu());
          if (chosen !== undefined) {
            return <Navigate to={`/shopping/${chosen.id}`} replace />;
          }
          return (
            <>
              <p className="text-muted-foreground">
                No menus yet. Add one to get its shopping list.
              </p>
              <Link to="/menus/new" className={buttonVariants()}>
                Add menu
              </Link>
            </>
          );
        }}
      </QueryContent>
    </main>
  );
};
