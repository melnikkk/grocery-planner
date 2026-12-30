import type { ListedStore } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useDeleteStore } from '../mutations';

interface DeleteStoreDialogProps {
  store: ListedStore;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onDeleted: () => void;
  onCancel: () => void;
}

const consequence = (productCount: number): string => {
  switch (productCount) {
    case 0:
      return 'No products use this store.';
    case 1:
      return '1 product uses this store. It will then have no store.';
    default:
      return `${productCount} products use this store. They will then have no store.`;
  }
};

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
      description={consequence(store.productCount)}
      confirmLabel="Delete"
      failureMessage={() => 'Not deleted. Check your connection and try again.'}
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(store.id)}
      onDone={onDeleted}
      onCancel={onCancel}
    />
  );
};
