import { useId, useState } from 'react';
import { Button } from './button';
import { Dialog, type DialogProps } from './dialog';

interface ConfirmDialogProps extends Pick<DialogProps, 'title' | 'fallbackFocusRef' | 'onCancel'> {
  description: string;
  confirmLabel: string;
  failureMessage: string;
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
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');
  const busy = status === 'busy';

  const confirm = async (): Promise<void> => {
    setStatus('busy');
    try {
      await action();
    } catch {
      setStatus('failed');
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
      {status === 'failed' && <p role="alert">{failureMessage}</p>}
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
