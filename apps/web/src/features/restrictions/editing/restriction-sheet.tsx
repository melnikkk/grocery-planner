import { restrictionTypes, type Eater, type Restriction } from '@grocery-planner/shared';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { FocusedAlert } from '@/shared/ui/focused-alert';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { useChangeRestriction, useRemoveRestriction } from '../mutations';
import type { RestrictionDialogProps } from '../restriction-dialog-props';
import { typeNames } from './type-names';

export const RestrictionSheet = ({
  eater,
  restriction: { id, product, type },
  fallbackFocusRef,
  onDone,
  onCancel,
}: RestrictionDialogProps & { eater: Eater; restriction: Restriction }) => {
  const change = useChangeRestriction(id);
  const removal = useRemoveRestriction(id);
  const busy = change.isPending || removal.isPending;
  const error = change.error ?? removal.error;
  // The sheet goes with a removed row before the save has finished, which would drop a callback
  // passed to mutate. A failure is shown in the sheet.
  const finish = (saving: Promise<unknown>, announcement: string): void => {
    void saving.then(
      () => onDone(announcement),
      () => undefined,
    );
  };

  return (
    <Dialog
      title={`${eater.name}: ${product.name}`}
      placement="bottom"
      busy={busy}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <p className="text-muted-foreground">{typeNames[type]}</p>
      <SheetActions busy={busy} onCancel={onCancel}>
        {error !== null && <FocusedAlert>{saveFailureMessage(error, {})}</FocusedAlert>}
        {restrictionTypes
          .filter((other) => other !== type)
          .map((other) => (
            <Button
              key={other}
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                finish(
                  change.mutateAsync(other),
                  `${product.name} was changed to ${typeNames[other].toLowerCase()}`,
                );
              }}
            >
              Change to {typeNames[other].toLowerCase()}
            </Button>
          ))}
        <Button
          type="button"
          variant="destructiveOutline"
          disabled={busy}
          onClick={() => {
            finish(removal.mutateAsync(), `${product.name} was removed for ${eater.name}`);
          }}
        >
          Remove
        </Button>
      </SheetActions>
    </Dialog>
  );
};
