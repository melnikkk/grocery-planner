import type { MenuDish } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useRemoveDish } from '../mutations';

interface RemoveDishDialogProps {
  menuId: string;
  dish: MenuDish;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRemoved: () => void;
  onCancel: () => void;
}

// For a dish that cannot be put back.
export const RemoveDishDialog = ({
  menuId,
  dish,
  fallbackFocusRef,
  onRemoved,
  onCancel,
}: RemoveDishDialogProps) => {
  const { mutateAsync } = useRemoveDish(menuId, dish.id);

  return (
    <ConfirmDialog
      title={`Remove ${dish.recipe.name} from the menu?`}
      description="It cannot be put back, because its recipe was deleted."
      confirmLabel="Remove"
      failureMessage={() => 'Not removed. Check your connection and try again.'}
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync()}
      onDone={onRemoved}
      onCancel={onCancel}
    />
  );
};
