import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { ShoppingList } from '@/features/list/components/shopping-list';
import { useList } from '@/features/list/queries';
import { HouseholdLink } from '@/features/members/components/household-link';
import { MenuSwitcher } from '@/features/menus/components/menu-switcher';
import { writeLastListMenu } from '@/features/menus/last-list-menu';
import { useMenu, useMenus } from '@/features/menus/queries';
import { useMenuTitle } from '@/features/menus/use-menu-title';
import { useChangeProducts } from '@/features/products/queries';
import { useStores } from '@/features/stores/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { buttonVariants } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';
import { QueryContent } from '@/shared/ui/query-content';
import { cn } from '@/shared/ui/utils';

export const ShoppingListPage = () => {
  const { id = '' } = useParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const menu = useMenu(id);
  const list = useList(id);
  // Asked for here, so that they are refreshed for the way out of a missing menu too.
  const menus = useMenus();
  const stores = useStores();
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
    <main className="mx-auto flex min-h-[calc(100dvh-var(--tab-bar-height))] max-w-xl flex-col gap-4 px-6 pt-6">
      <PageHeader
        headingRef={headingRef}
        title={
          missing ? (
            title
          ) : (
            <MenuSwitcher menuId={id} title={title} menus={menus} fallbackFocusRef={headingRef} />
          )
        }
      >
        <HouseholdLink />
      </PageHeader>
      {missing ? (
        <>
          <p role="alert">This menu does not exist.</p>
          <Link to="/shopping" className={cn(buttonVariants({ variant: 'outline' }), 'self-start')}>
            Go to the current list
          </Link>
        </>
      ) : (
        <QueryContent query={menu} name="menu">
          {({ ended }) => (
            <QueryContent query={list} name="shopping list">
              {() => (
                <ShoppingList
                  menuId={id}
                  ended={ended}
                  stores={stores}
                  dishesPath={`/menus/${id}`}
                  setUsualStore={({ productId, storeId }) =>
                    // A product bought fresh is listed under Buy fresh, whatever its store is.
                    changeProducts({ productIds: [productId], storeId, buyFresh: false })
                  }
                />
              )}
            </QueryContent>
          )}
        </QueryContent>
      )}
    </main>
  );
};
