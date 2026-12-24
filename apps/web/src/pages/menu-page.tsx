import { Link, useNavigate, useParams } from 'react-router';
import { DeleteMenuButton } from '@/features/menus/components/delete-menu-button';
import { MenuDishes } from '@/features/menus/components/menu-dishes';
import { formatDateRange } from '@/features/menus/calendar-days';
import { useDeleteMenu, useMenu } from '@/features/menus/queries';
import { useRecipes } from '@/features/recipes/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { buttonVariants } from '@/shared/ui/button';
import { QueryContent } from '@/shared/ui/query-content';

export const MenuPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const menu = useMenu(id);
  const recipes = useRecipes();
  const deletion = useDeleteMenu();
  // While this member deletes it, refetches report it missing before the page is left.
  const deleting = deletion.isPending || deletion.isSuccess;
  const missing = !deleting && isMissingRecord(menu.error);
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
        <QueryContent query={menu} name="menu">
          {(loaded) => (
            <>
              <MenuDishes key={loaded.id} menu={loaded} recipes={recipes} />
              <div className="flex flex-wrap gap-3">
                <Link
                  to={`/menus/${loaded.id}/edit`}
                  className={buttonVariants({ variant: 'outline' })}
                >
                  Change dates
                </Link>
                <DeleteMenuButton
                  menu={loaded}
                  remove={() => deletion.mutateAsync(loaded.id)}
                  onRemoved={() => {
                    void navigate('/menus', { replace: true });
                  }}
                />
              </div>
            </>
          )}
        </QueryContent>
      )}
    </main>
  );
};
