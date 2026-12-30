import type { MenuSummary } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { formatDateRange } from '../calendar-days';

interface DeleteMenuDialogProps {
  menu: MenuSummary;
  remove: () => Promise<void>;
  onRemoved: () => void;
  onCancel: () => void;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const DeleteMenuDialog = ({
  menu,
  remove,
  onRemoved,
  onCancel,
  fallbackFocusRef,
}: DeleteMenuDialogProps) => (
  <ConfirmDialog
    title={`Delete the menu for ${formatDateRange(menu)}?`}
    description="Its shopping list is deleted too, for everyone in the household."
    confirmLabel="Delete"
    failureMessage={() => 'Not deleted. Check your connection and try again.'}
    fallbackFocusRef={fallbackFocusRef}
    action={remove}
    onDone={onRemoved}
    onCancel={onCancel}
  />
);
