import { useNavigate, useParams } from 'react-router';
import { formatDateRange } from '@/features/menus/calendar-days';
import { CopyMenuForm } from '@/features/menus/manage/copy-menu-form';
import { useCopyMenu } from '@/features/menus/mutations';
import { useMenu } from '@/features/menus/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { useGoBack } from '@/shared/hooks/use-go-back';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { ErrorMessage } from '@/shared/ui/error-message';
import { QueryContent } from '@/shared/ui/query-content';

export const CopyMenuPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack(`/menus/${id}`);
  const menu = useMenu(id);
  const { mutateAsync } = useCopyMenu(id);
  // Once loaded, the form stays, so that the chosen date survives when someone else deletes it.
  const missing = menu.data === undefined && isMissingRecord(menu.error);
  const title = missing ? 'Menu not found' : 'Copy menu';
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
                The new menu has the same length and dishes as {formatDateRange(loaded)}. Its
                shopping list starts without extras and ticks.
              </p>
              <CopyMenuForm
                key={loaded.id}
                dishes={loaded.dishes}
                copy={mutateAsync}
                onCopied={(copied) => {
                  void navigate(`/menus/${copied.id}`, { replace: true });
                }}
                onCancel={goBack}
              />
            </>
          )}
        </QueryContent>
      )}
    </main>
  );
};
