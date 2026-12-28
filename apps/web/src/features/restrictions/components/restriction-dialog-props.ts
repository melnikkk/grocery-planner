import type { RefObject } from 'react';

export interface RestrictionDialogProps {
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onDone: (announcement: string) => void;
  onCancel: () => void;
}
