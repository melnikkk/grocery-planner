import { useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ShoppingListLink } from '@/features/list/components/shopping-list-link';
import { formatDateRange } from '@/features/menus/calendar-days';
import { MenuActions } from '@/features/menus/manage/menu-actions';
import { MenuDishes } from '@/features/menus/dishes/menu-dishes';
import { useDeleteMenu } from '@/features/menus/mutations';
import { useMenu } from '@/features/menus/queries';
import { useMenuTitle } from '@/features/menus/use-menu-title';
import { useRecipes } from '@/features/recipes/queries';
import { FoodWarningsNotice } from '@/features/restrictions/warnings/food-warnings-notice';
import { isMissingRecord } from '@/shared/api/missing-record';
import { ActionsButton } from '@/shared/ui/actions-button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { PageHeader } from '@/shared/ui/page-header';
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
  const title = useMenuTitle(menu.data, missing);
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link to="/menus" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Back to menus
      </Link>
      <PageHeader title={title} headingRef={headingRef}>
        {menu.data !== undefined && !missing && (
          <ActionsButton label={`More actions for ${formatDateRange(menu.data)}`}>
            {(close) => (
              <MenuActions
                menu={menu.data}
                remove={() => deletion.mutateAsync(id)}
                onRemoved={() => {
                  void navigate('/menus', { replace: true });
                }}
                fallbackFocusRef={headingRef}
                onClose={close}
              />
            )}
          </ActionsButton>
        )}
      </PageHeader>
      {missing ? (
        <ErrorMessage>This menu does not exist.</ErrorMessage>
      ) : (
        <>
          <ShoppingListLink menuId={id} />
          <FoodWarningsNotice />
          <QueryContent query={menu} name="menu">
            {(loaded) => <MenuDishes key={loaded.id} menu={loaded} recipes={recipes} />}
          </QueryContent>
        </>
      )}
    </main>
  );
};
