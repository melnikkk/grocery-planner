import { useEffect, useId, useLayoutEffect, useRef, type RefObject } from 'react';
import { Button } from './button';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  error?: string | undefined;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onConfirm: () => void;
  onCancel: () => void;
}

// Native <dialog>, because shadcn/ui's dialogs inject a <style> element that the
// content security policy blocks. Without overflow, the backdrop ignores
// overscroll-behavior and the page behind scrolls.
export const ConfirmDialog = ({
  title,
  description,
  confirmLabel,
  busy,
  error,
  fallbackFocusRef,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // A layout effect closes the dialog while it is still in the page. Otherwise the
  // browser cannot return focus to the button that opened it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);

  // The button that opened the dialog can disappear together with it.
  useEffect(() => {
    const fallback = fallbackFocusRef.current;
    return () => {
      if (document.activeElement === document.body) {
        fallback?.focus();
      }
    };
  }, [fallbackFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="m-auto w-[calc(100%-2rem)] max-w-md space-y-4 overscroll-contain rounded-lg border bg-background p-6 text-foreground backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onCancel();
        }
      }}
      onClose={(event) => {
        if (!event.currentTarget.open) {
          onCancel();
        }
      }}
    >
      <h2 id={titleId} className="text-lg font-semibold break-words">
        {title}
      </h2>
      <p id={descriptionId} className="text-muted-foreground">
        {description}
      </p>
      {error !== undefined && <p role="alert">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
};
