import type { ExtraLine, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { QueryContent } from '@/shared/ui/query-content';
import { toExtraFormValues } from '../extra-form-values';
import { useDeleteExtra, useUpdateExtra } from '../queries';
import { deleteFailureMessages } from '../save-failure-messages';
import { ExtraForm } from './extra-form';
import type { LineDialogProps } from './line-dialog-props';
import { SheetActions } from './sheet-actions';

interface ExtraDialogProps extends LineDialogProps {
  line: ExtraLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
}

export const ExtraDialog = ({
  menuId,
  line,
  stores,
  fallbackFocusRef,
  announce,
  onClose,
}: ExtraDialogProps) => {
  const update = useUpdateExtra(menuId);
  const deletion = useDeleteExtra(menuId);
  const [editing, setEditing] = useState(false);
  const busy = update.isPending || deletion.isPending;

  return (
    <Dialog
      title={editing ? `Edit ${line.name}` : line.name}
      placement="bottom"
      busy={busy}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      {editing ? (
        <QueryContent query={stores} name="stores">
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
        </QueryContent>
      ) : (
        <SheetActions busy={busy} onCancel={onClose}>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setEditing(true);
            }}
          >
            Edit
          </Button>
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
