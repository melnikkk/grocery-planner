import type { MenuLine } from '@grocery-planner/shared';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { useChangeLineAmount, useChangeLineStatus } from '../queries';
import { AmountForm } from './amount-form';
import type { LineDialogProps } from './line-dialog-props';
import { SheetActions } from './sheet-actions';

export const MenuLineDialog = ({
  menuId,
  line,
  fallbackFocusRef,
  announce,
  onClose,
}: LineDialogProps & { line: MenuLine }) => {
  const changeStatus = useChangeLineStatus(menuId, line.id);
  const { mutateAsync, isPending } = useChangeLineAmount(menuId, line.id);
  const [changingAmount, setChangingAmount] = useState(false);

  return (
    <Dialog
      title={changingAmount ? `Amount of ${line.name}` : line.name}
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      {changingAmount ? (
        <AmountForm
          line={line}
          save={mutateAsync}
          onSaved={() => {
            announce(`The amount of ${line.name} was saved`);
            onClose();
          }}
          onCancel={onClose}
        />
      ) : (
        <SheetActions busy={isPending} onCancel={onClose}>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              changeStatus('at_home');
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
              setChangingAmount(true);
            }}
          >
            Change amount
          </Button>
        </SheetActions>
      )}
    </Dialog>
  );
};
