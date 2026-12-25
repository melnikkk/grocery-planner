import { Link, useNavigate, useParams } from 'react-router';
import { DeleteMenuButton } from '@/features/menus/components/delete-menu-button';
import { MenuDishes } from '@/features/menus/components/menu-dishes';
import { MenuView } from '@/features/menus/components/menu-view';
import { useDeleteMenu, useMenu } from '@/features/menus/queries';
import { useRecipes } from '@/features/recipes/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { buttonVariants } from '@/shared/ui/button';

export const MenuPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const menu = useMenu(id);
  const recipes = useRecipes();
  const deletion = useDeleteMenu();
  // While this member deletes it, refetches report it missing before the page is left.
  const deleting = deletion.isPending || deletion.isSuccess;
  const missing = !deleting && isMissingRecord(menu.error);

  return (
    <MenuView menuId={id} menu={menu} missing={missing}>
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
    </MenuView>
  );
};
