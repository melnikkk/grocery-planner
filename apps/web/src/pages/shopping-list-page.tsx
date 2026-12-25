import { useParams } from 'react-router';
import { ShoppingList } from '@/features/list/components/shopping-list';
import { useList } from '@/features/list/queries';
import { MenuView } from '@/features/menus/components/menu-view';
import { useMenu } from '@/features/menus/queries';
import { useStores } from '@/features/stores/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { QueryContent } from '@/shared/ui/query-content';

export const ShoppingListPage = () => {
  const { id = '' } = useParams();
  const menu = useMenu(id);
  const list = useList(id);
  const stores = useStores();

  return (
    <MenuView menuId={id} menu={menu} missing={isMissingRecord(menu.error)}>
      {({ ended }) => (
        <QueryContent query={list} name="shopping list">
          {() => (
            <ShoppingList menuId={id} ended={ended} stores={stores} dishesPath={`/menus/${id}`} />
          )}
        </QueryContent>
      )}
    </MenuView>
  );
};
