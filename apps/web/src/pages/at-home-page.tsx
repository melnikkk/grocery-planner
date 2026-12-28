import { Link, useLocation, useParams } from 'react-router';
import { AtHomeCheck } from '@/features/list/components/at-home-check';
import { useList } from '@/features/list/queries';
import { MissingListMenu } from '@/features/menus/components/missing-list-menu';
import { useMenu } from '@/features/menus/queries';
import { FoodWarningsNotice } from '@/features/restrictions/components/food-warnings-notice';
import { isMissingRecord } from '@/shared/api/missing-record';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { QueryContent } from '@/shared/ui/query-content';

export const AtHomePage = () => {
  const { id = '' } = useParams();
  const { search } = useLocation();
  const menu = useMenu(id);
  const list = useList(id);
  const missing = isMissingRecord(menu.error);
  const title = missing ? 'Menu not found' : 'What do you have?';
  usePageTitle(title);
  // The store filter of the list comes along, to still be there on the way back.
  const listPath = { pathname: `/shopping/${id}`, search };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-var(--tab-bar-height))] max-w-xl flex-col gap-4 px-6 pt-6">
      <Link
        to={listPath}
        className="inline-flex min-h-11 items-center self-start underline underline-offset-4"
      >
        Back to the list
      </Link>
      <h1 className="text-2xl font-semibold break-words">{title}</h1>
      {missing ? (
        <MissingListMenu />
      ) : (
        <>
          <FoodWarningsNotice />
          <QueryContent query={menu} name="menu">
            {() => (
              <QueryContent query={list} name="shopping list">
                {() => <AtHomeCheck menuId={id} listPath={listPath} />}
              </QueryContent>
            )}
          </QueryContent>
        </>
      )}
    </main>
  );
};
