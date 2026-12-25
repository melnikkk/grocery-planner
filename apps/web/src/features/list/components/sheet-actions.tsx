import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/button';

interface SheetActionsProps {
  busy: boolean;
  onCancel: () => void;
  children: ReactNode;
}

export const SheetActions = ({ busy, onCancel, children }: SheetActionsProps) => (
  <div className="flex flex-col gap-3">
    {children}
    <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
      Cancel
    </Button>
  </div>
);
