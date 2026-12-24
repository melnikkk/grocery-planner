import type { Store } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useDeleteStore } from '../queries';

interface DeleteStoreDialogProps {
  store: Store;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onDeleted: () => void;
  onCancel: () => void;
}

export const DeleteStoreDialog = ({
  store,
  fallbackFocusRef,
  onDeleted,
  onCancel,
}: DeleteStoreDialogProps) => {
  const { mutateAsync } = useDeleteStore();

  return (
    <ConfirmDialog
      title={`Delete ${store.name}?`}
      description="It will be deleted for everyone in the household."
      confirmLabel="Delete"
      failureMessage="Not deleted. Check your connection and try again."
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(store.id)}
      onDone={onDeleted}
      onCancel={onCancel}
    />
  );
};
