import type { RefObject } from 'react';

export interface LineDialogProps {
  menuId: string;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  onClose: () => void;
  onMoved: (lineId: string) => void;
}
