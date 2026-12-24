import type { Store } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import { useUpdateStore } from '../queries';
import { StoreForm } from './store-form';

interface RenameStoreDialogProps {
  store: Store;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRenamed: (store: Store) => void;
  onCancel: () => void;
}

export const RenameStoreDialog = ({
  store,
  fallbackFocusRef,
  onRenamed,
  onCancel,
}: RenameStoreDialogProps) => {
  const { mutateAsync, isPending } = useUpdateStore();

  return (
    <Dialog
      title={`Rename ${store.name}`}
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <StoreForm
        label="Name"
        submitLabel="Save"
        initialName={store.name}
        save={({ name }) => mutateAsync({ id: store.id, name })}
        onSaved={onRenamed}
        onCancel={onCancel}
      />
    </Dialog>
  );
};
