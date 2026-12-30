import { useParams } from 'react-router';
import { MenuForm } from '@/features/menus/manage/menu-form';
import { useUpdateMenu } from '@/features/menus/mutations';
import { useMenuToEdit } from '@/features/menus/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { useGoBack } from '@/shared/hooks/use-go-back';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { ErrorMessage } from '@/shared/ui/error-message';
import { QueryContent } from '@/shared/ui/query-content';

export const EditMenuPage = () => {
  const { id = '' } = useParams();
  const goBack = useGoBack(`/menus/${id}`);
  const menu = useMenuToEdit(id);
  const { mutateAsync } = useUpdateMenu(id);
  // Once loaded, the form stays, so that typed changes survive when someone else deletes it.
  const missing = menu.data === undefined && isMissingRecord(menu.error);
  const title = missing ? 'Menu not found' : 'Change dates';
  usePageTitle(title);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {missing ? (
        <ErrorMessage>This menu does not exist.</ErrorMessage>
      ) : (
        <QueryContent query={menu} name="menu">
          {(loaded) => (
            <>
              <p className="text-muted-foreground">
                Dishes on days outside the new dates move to “Any day”.
              </p>
              <MenuForm
                key={loaded.id}
                initialValues={{ startDate: loaded.startDate, endDate: loaded.endDate }}
                save={(input) => mutateAsync({ id: loaded.id, input })}
                onSaved={goBack}
                onCancel={goBack}
              />
            </>
          )}
        </QueryContent>
      )}
    </main>
  );
};
