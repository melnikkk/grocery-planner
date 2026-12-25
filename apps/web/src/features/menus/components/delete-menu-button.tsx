import type { Menu } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { DeleteMenuDialog } from './delete-menu-dialog';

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
        <DeleteMenuDialog
          menu={menu}
          remove={remove}
          onRemoved={onRemoved}
          fallbackFocusRef={buttonRef}
          onCancel={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
};
