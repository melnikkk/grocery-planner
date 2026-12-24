import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from './button';

export interface DialogProps {
  title: string;
  role?: 'dialog' | 'alertdialog';
  describedBy?: string;
  busy: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onCancel: () => void;
  children: ReactNode;
}

// Native <dialog>, because shadcn/ui's dialogs inject a <style> element that the
// content security policy blocks. Without overflow, the backdrop ignores
// overscroll-behavior and the page behind scrolls.
export const Dialog = ({
  title,
  role = 'dialog',
  describedBy,
  busy,
  fallbackFocusRef,
  onCancel,
  children,
}: DialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
      role={role}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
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
      {children}
    </dialog>
  );
};

// Safari does not focus a clicked button, so focus could not return to it.
export const DialogTrigger = ({ onClick, ...props }: ComponentProps<typeof Button>) => (
  <Button
    type="button"
    onClick={(event) => {
      event.currentTarget.focus();
      onClick?.(event);
    }}
    {...props}
  />
);
