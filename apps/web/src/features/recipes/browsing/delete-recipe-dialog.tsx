import type { RecipeSummary } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';

interface DeleteRecipeDialogProps {
  recipe: Pick<RecipeSummary, 'id' | 'name'>;
  remove: () => Promise<void>;
  onRemoved: () => void;
  onCancel: () => void;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const DeleteRecipeDialog = ({
  recipe,
  remove,
  onRemoved,
  onCancel,
  fallbackFocusRef,
}: DeleteRecipeDialogProps) => (
  <ConfirmDialog
    title={`Delete ${recipe.name}?`}
    description="It will be deleted for everyone in the household."
    confirmLabel="Delete"
    failureMessage={() => 'Not deleted. Check your connection and try again.'}
    fallbackFocusRef={fallbackFocusRef}
    action={remove}
    onDone={onRemoved}
    onCancel={onCancel}
  />
);
