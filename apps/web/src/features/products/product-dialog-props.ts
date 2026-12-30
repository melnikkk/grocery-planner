import type { Store } from '@grocery-planner/shared';
import type { RefObject } from 'react';

export interface ProductDialogProps {
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onDone: (announcement: string) => void;
  onCancel: () => void;
}

export interface ProductFormDialogProps extends ProductDialogProps {
  stores: ReadonlyArray<Store>;
}
