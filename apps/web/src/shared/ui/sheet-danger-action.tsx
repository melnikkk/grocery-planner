import type { ReactNode } from 'react';
import { DialogTrigger } from './dialog-trigger';

interface SheetDangerActionProps {
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}

// Set apart at the end of a sheet, away from the buttons that are used most.
export const SheetDangerAction = ({ disabled, onClick, children }: SheetDangerActionProps) => (
  <div className="border-t pt-4">
    <DialogTrigger
      variant="destructiveOutline"
      className="w-full"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </DialogTrigger>
  </div>
);
