import type { Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Dialog } from '@/shared/ui/dialog';
import { emptyExtra } from '../extra-form-values';
import { useAddExtra } from '../queries';
import { ExtraForm } from './extra-form';
import type { LineDialogProps } from './line-dialog-props';
import { StoresContent } from './stores-content';

export const AddExtraDialog = ({
  menuId,
  stores,
  fallbackFocusRef,
  announce,
  onClose,
}: LineDialogProps & { stores: UseQueryResult<ReadonlyArray<Store>> }) => {
  const { mutateAsync, isPending } = useAddExtra(menuId);

  return (
    <Dialog
      title="Add an extra"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      <StoresContent stores={stores} onCancel={onClose}>
        {(loaded) => (
          <ExtraForm
            initialValues={emptyExtra}
            stores={loaded}
            save={mutateAsync}
            onSaved={(name) => {
              announce(`${name} was added`);
              onClose();
            }}
            onCancel={onClose}
          />
        )}
      </StoresContent>
    </Dialog>
  );
};
