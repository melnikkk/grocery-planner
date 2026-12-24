import type { Menu } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { formatDateRange } from '../format-date-range';

interface DeleteMenuButtonProps {
  menu: Menu;
  remove: () => Promise<void>;
  onRemoved: () => void;
}

export const DeleteMenuButton = ({ menu, remove, onRemoved }: DeleteMenuButtonProps) => {
  const [confirming, setConfirming] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <DialogTrigger
        ref={buttonRef}
        variant="outline"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete menu
      </DialogTrigger>
      {confirming && (
        <ConfirmDialog
          title={`Delete the menu for ${formatDateRange(menu)}?`}
          description="Its shopping list is deleted too, for everyone in the household."
          confirmLabel="Delete"
          failureMessage={() => 'Not deleted. Check your connection and try again.'}
          fallbackFocusRef={buttonRef}
          action={remove}
          onDone={onRemoved}
          onCancel={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
};
