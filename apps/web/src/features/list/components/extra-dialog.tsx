import type { OneOffLine, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { toExtraFormValues } from '../extra-form-values';
import { useDeleteExtra, useUpdateExtra } from '../queries';
import { isTaken } from '../line-changes';
import { deleteFailureMessages } from '../save-failure-messages';
import { ExtraForm } from './extra-form';
import type { LineDialogProps } from './line-dialog-props';
import { MoveButton } from './move-button';
import { MoveOptions } from './move-options';
import { StoresContent } from './stores-content';

interface ExtraDialogProps extends LineDialogProps {
  line: OneOffLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
}

export const ExtraDialog = (props: ExtraDialogProps) => {
  const { menuId, line, stores, fallbackFocusRef, announce, onClose } = props;
  const update = useUpdateExtra(menuId);
  const deletion = useDeleteExtra(menuId);
  const [view, setView] = useState<'actions' | 'edit' | 'move'>('actions');
  const busy = update.isPending || deletion.isPending;
  // A line that has been taken in the meantime can no longer be moved.
  const shownView = view === 'move' && isTaken(line) ? 'actions' : view;
  const titles = { actions: line.name, edit: `Edit ${line.name}`, move: `Move ${line.name}` };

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
            <ExtraForm
              initialValues={toExtraFormValues(line)}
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
            variant="destructive"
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
          {deletion.isError && (
            <p role="alert">{saveFailureMessage(deletion.error, deleteFailureMessages)}</p>
          )}
        </SheetActions>
      )}
    </Dialog>
  );
};
