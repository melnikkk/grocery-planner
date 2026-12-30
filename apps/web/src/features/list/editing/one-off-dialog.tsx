import type { ListLine, OneOffLine, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { ErrorMessage } from '@/shared/ui/error-message';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { toOneOffFormValues } from './one-off-form-values';
import { useDeleteOneOff, useSaveToProducts, useUpdateOneOff } from '../mutations';
import { isTaken } from '../line-changes';
import { deleteFailureMessages, saveFailureMessages } from '../save-failure-messages';
import { OneOffForm } from './one-off-form';
import type { LineDialogProps } from './line-dialog-props';
import { MoveButton } from './move-button';
import { MoveOptions } from './move-options';
import { StoresContent } from './stores-content';

interface OneOffDialogProps extends LineDialogProps {
  line: OneOffLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
}

export const OneOffDialog = (props: OneOffDialogProps) => {
  const { menuId, line, stores, fallbackFocusRef, announce, onClose } = props;
  const update = useUpdateOneOff(menuId);
  const deletion = useDeleteOneOff(menuId);
  const productSave = useSaveToProducts(menuId, line.id);
  const [view, setView] = useState<'actions' | 'edit' | 'move'>('actions');
  const busy = update.isPending || deletion.isPending || productSave.isPending;
  // A line that has been taken in the meantime can no longer be moved.
  const shownView = view === 'move' && isTaken(line) ? 'actions' : view;
  const titles = { actions: line.name, edit: `Edit ${line.name}`, move: `Move ${line.name}` };

  // The dialog can be gone by the time the save is done, as the line is then a product's.
  const saveAsProduct = async (buyOften: boolean): Promise<void> => {
    let saved: ListLine;
    try {
      saved = await productSave.mutateAsync({ buyOften });
    } catch {
      return;
    }
    const place = buyOften ? 'Products as “buy often”' : 'Products';
    const joined = saved.id === line.id ? '' : ' and joined with its line';
    announce(`${line.name} was saved to ${place}${joined}`);
    onClose();
  };

  return (
    <Dialog
      title={titles[shownView]}
      placement="bottom"
      busy={busy}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      {shownView === 'edit' && (
        <StoresContent stores={stores} onCancel={onClose}>
          {(loaded) => (
            <OneOffForm
              initialValues={toOneOffFormValues(line)}
              stores={loaded}
              save={(input) => update.mutateAsync({ id: line.id, input })}
              onSaved={(name) => {
                announce(`${name} was saved`);
                onClose();
              }}
              onCancel={onClose}
            />
          )}
        </StoresContent>
      )}
      {shownView === 'move' && <MoveOptions {...props} />}
      {shownView === 'actions' && (
        <SheetActions busy={busy} onCancel={onClose}>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void saveAsProduct(false)}
          >
            Save to Products
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void saveAsProduct(true)}
          >
            Save as “buy often”
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setView('edit');
            }}
          >
            Edit
          </Button>
          {!isTaken(line) && (
            <MoveButton
              onClick={() => {
                setView('move');
              }}
            />
          )}
          <Button
            type="button"
            variant="destructiveOutline"
            disabled={busy}
            onClick={() => {
              deletion.mutate(line.id, {
                onSuccess: () => {
                  announce(`${line.name} was deleted`);
                  onClose();
                },
              });
            }}
          >
            Delete
          </Button>
          {productSave.isError && (
            <ErrorMessage>
              {saveFailureMessage(productSave.error, saveFailureMessages)}
            </ErrorMessage>
          )}
          {deletion.isError && (
            <ErrorMessage>{saveFailureMessage(deletion.error, deleteFailureMessages)}</ErrorMessage>
          )}
        </SheetActions>
      )}
    </Dialog>
  );
};
