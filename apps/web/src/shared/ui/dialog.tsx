import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { cn } from './utils';

export interface DialogProps {
  title: string;
  role?: 'dialog' | 'alertdialog';
  placement?: keyof typeof placements;
  describedBy?: string;
  busy: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onCancel: () => void;
  children: ReactNode;
}

// "bottom" is a sheet at the bottom of a phone screen and a centred dialog on a wider one.
const placements = {
  center: 'm-auto w-[calc(100%-2rem)] max-w-md rounded-lg',
  bottom:
    'mx-auto mt-auto mb-0 w-full max-w-full rounded-t-lg sm:mb-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-lg',
};

// Native <dialog>, because shadcn/ui's dialogs inject a <style> element that the
// content security policy blocks. Without overflow, the backdrop ignores
// overscroll-behavior and the page behind scrolls.
export const Dialog = ({
  title,
  role = 'dialog',
  placement = 'center',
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
      className={cn(
        'space-y-4 overscroll-contain border bg-popover p-6 text-popover-foreground backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-overlay',
        placements[placement],
      )}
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
