import type { ProductLine, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { isTaken } from '../line-changes';
import { useChangeLine, useChangeLineAmount } from '../queries';
import { AmountForm } from './amount-form';
import type { LineDialogProps } from './line-dialog-props';
import { MoveButton } from './move-button';
import { MoveOptions } from './move-options';

interface MenuLineDialogProps extends LineDialogProps {
  line: ProductLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
}

export const MenuLineDialog = (props: MenuLineDialogProps) => {
  const { menuId, line, fallbackFocusRef, announce, onClose } = props;
  const changeLine = useChangeLine(menuId, line.id);
  const { mutateAsync, isPending } = useChangeLineAmount(menuId, line.id);
  const [view, setView] = useState<'actions' | 'amount' | 'move'>('actions');
  // A line that has been taken in the meantime can no longer be moved.
  const shownView = view === 'move' && isTaken(line) ? 'actions' : view;
  const titles = {
    actions: line.name,
    amount: `Amount of ${line.name}`,
    move: `Move ${line.name}`,
  };

  return (
    <Dialog
      title={titles[shownView]}
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      {shownView === 'amount' && (
        <AmountForm
          line={line}
          save={mutateAsync}
          onSaved={() => {
            announce(`The amount of ${line.name} was saved`);
            onClose();
          }}
          onCancel={onClose}
        />
      )}
      {shownView === 'move' && <MoveOptions {...props} />}
      {shownView === 'actions' && (
        <SheetActions busy={isPending} onCancel={onClose}>
          {line.status === 'open' && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  changeLine({ status: 'at_home' });
                  announce(`${line.name} moved to Already at home`);
                  onClose();
                }}
              >
                Already at home
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setView('amount');
                }}
              >
                Change amount
              </Button>
            </>
          )}
          {!isTaken(line) && (
            <MoveButton
              onClick={() => {
                setView('move');
              }}
            />
          )}
        </SheetActions>
      )}
    </Dialog>
  );
};
