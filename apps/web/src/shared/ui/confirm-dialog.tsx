import { useId, useState } from 'react';
import { Button } from './button';
import { Dialog, type DialogProps } from './dialog';

interface ConfirmDialogProps extends Pick<DialogProps, 'title' | 'fallbackFocusRef' | 'onCancel'> {
  description: string;
  confirmLabel: string;
  failureMessage: (error: unknown) => string;
  action: () => Promise<unknown>;
  onDone: () => void;
}

export const ConfirmDialog = ({
  title,
  description,
  confirmLabel,
  failureMessage,
  fallbackFocusRef,
  action,
  onDone,
  onCancel,
}: ConfirmDialogProps) => {
  const descriptionId = useId();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | undefined>();

  const confirm = async (): Promise<void> => {
    setBusy(true);
    setFailure(undefined);
    try {
      await action();
    } catch (error) {
      setFailure(failureMessage(error));
      setBusy(false);
      return;
    }
    onDone();
  };

  return (
    <Dialog
      title={title}
      role="alertdialog"
      describedBy={descriptionId}
      busy={busy}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <p id={descriptionId} className="text-muted-foreground">
        {description}
      </p>
      {failure !== undefined && (
        <p role="alert" className="break-words">
          {failure}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={() => void confirm()}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
};
