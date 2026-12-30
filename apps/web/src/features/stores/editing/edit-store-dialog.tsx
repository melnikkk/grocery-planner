import type { Store } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import { NameForm } from '@/shared/ui/name-form';
import { SheetDangerAction } from '@/shared/ui/sheet-danger-action';
import { useUpdateStore } from '../mutations';
import { storeSaveFailures } from './store-save-failures';

interface EditStoreDialogProps {
  store: Store;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRenamed: (store: Store) => void;
  onDelete: () => void;
  onCancel: () => void;
}

export const EditStoreDialog = ({
  store,
  fallbackFocusRef,
  onRenamed,
  onDelete,
  onCancel,
}: EditStoreDialogProps) => {
  const { mutateAsync, isPending } = useUpdateStore();

  return (
    <Dialog
      title={store.name}
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <NameForm
        initialName={store.name}
        failureMessages={storeSaveFailures}
        save={({ name }) => mutateAsync({ id: store.id, name })}
        onSaved={onRenamed}
        onCancel={onCancel}
      />
      <SheetDangerAction disabled={isPending} onClick={onDelete}>
        Delete store
      </SheetDangerAction>
    </Dialog>
  );
};
