import type { Store } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import { NameForm } from '@/shared/ui/name-form';
import { useAddStore } from '../mutations';
import { storeSaveFailures } from './store-save-failures';

interface AddStoreDialogProps {
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onAdded: (store: Store) => void;
  onCancel: () => void;
}

export const AddStoreDialog = ({ fallbackFocusRef, onAdded, onCancel }: AddStoreDialogProps) => {
  const { mutateAsync, isPending } = useAddStore();

  return (
    <Dialog
      title="Add a store"
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <NameForm
        failureMessages={storeSaveFailures}
        save={mutateAsync}
        onSaved={onAdded}
        onCancel={onCancel}
      />
    </Dialog>
  );
};
