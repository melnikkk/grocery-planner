import { useState, type ReactNode, type RefObject } from 'react';
import { Button } from './button';
import { Dialog } from './dialog';
import { SheetActions } from './sheet-actions';

interface ActionsSheetProps {
  title: string;
  // Asks before deleting, in place of the sheet.
  confirmation: ReactNode;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
}

// The actions of a row, with Delete last.
export const ActionsSheet = ({
  title,
  confirmation,
  fallbackFocusRef,
  onClose,
  children,
}: ActionsSheetProps) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return confirmation;
  }
  return (
    <Dialog
      title={title}
      placement="bottom"
      busy={false}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      <SheetActions busy={false} onCancel={onClose}>
        {children}
        <Button
          type="button"
          variant="destructiveOutline"
          onClick={() => {
            setConfirming(true);
          }}
        >
          Delete
        </Button>
      </SheetActions>
    </Dialog>
  );
};
