import { useEffect, useRef } from 'react';
import { useParams } from 'react-router';
import { ShoppingList } from '@/features/list/components/shopping-list';
import { useList } from '@/features/list/queries';
import { HouseholdLink } from '@/features/members/components/household-link';
import { MenuSwitcher } from '@/features/menus/list-menu/menu-switcher';
import { MissingListMenu } from '@/features/menus/list-menu/missing-list-menu';
import { writeLastListMenu } from '@/features/menus/list-menu/last-list-menu';
import { useMenu, useMenus } from '@/features/menus/queries';
import { useMenuTitle } from '@/features/menus/use-menu-title';
import { useChangeProducts } from '@/features/products/mutations';
import { useProducts } from '@/features/products/queries';
import { FoodWarningsNotice } from '@/features/restrictions/warnings/food-warnings-notice';
import { useStores } from '@/features/stores/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { PageHeader } from '@/shared/ui/page-header';
import { QueryContent } from '@/shared/ui/query-content';

export const ShoppingListPage = () => {
  const { id = '' } = useParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const menu = useMenu(id);
  const list = useList(id);
  const menus = useMenus();
  const stores = useStores();
  const products = useProducts();
  const { mutateAsync: changeProducts } = useChangeProducts();
  const missing = isMissingRecord(menu.error);
  const title = useMenuTitle(menu.data, missing);
  const openMenuId = menu.data?.ended === false ? menu.data.id : undefined;

  useEffect(() => {
    if (openMenuId !== undefined) {
      writeLastListMenu(openMenuId);
    }
  }, [openMenuId]);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-var(--tab-bar-height))] max-w-xl flex-col gap-2 px-6 pt-4">
      <PageHeader
        headingRef={headingRef}
        title={
          missing ? (
            title
          ) : (
            <MenuSwitcher
              menuId={id}
              title={title}
              menu={menu.data}
              menus={menus}
              fallbackFocusRef={headingRef}
            />
          )
        }
      >
        <HouseholdLink />
      </PageHeader>
      {missing ? (
        <MissingListMenu />
      ) : (
        <>
          <FoodWarningsNotice />
          <QueryContent query={menu} name="menu">
            {({ ended }) => (
              <QueryContent query={list} name="shopping list">
                {() => (
                  <ShoppingList
                    menuId={id}
                    ended={ended}
                    stores={stores}
                    dishesPath={`/menus/${id}`}
                    products={products}
                    setUsualStore={({ productId, storeId }) =>
                      // A product bought fresh is listed under Buy fresh, whatever its store is.
                      changeProducts({ productIds: [productId], storeId, buyFresh: false })
                    }
                    setBuyOften={({ productId, buyOften }) =>
                      changeProducts({ productIds: [productId], buyOften })
                    }
                  />
                )}
              </QueryContent>
            )}
          </QueryContent>
        </>
      )}
    </main>
  );
};
