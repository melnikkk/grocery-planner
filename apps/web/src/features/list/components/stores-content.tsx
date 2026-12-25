import type { Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { QueryContent } from '@/shared/ui/query-content';
import { SheetActions } from '@/shared/ui/sheet-actions';

interface StoresContentProps {
  stores: UseQueryResult<ReadonlyArray<Store>>;
  onCancel: () => void;
  children: (loaded: ReadonlyArray<Store>) => ReactNode;
}

// The content brings its own Cancel, so one is only added while there is no content. A phone
// has no other way to close a dialog.
export const StoresContent = ({ stores, onCancel, children }: StoresContentProps) => {
  const content = (
    <QueryContent query={stores} name="stores">
      {children}
    </QueryContent>
  );
  return stores.data === undefined ? (
    <SheetActions busy={false} onCancel={onCancel}>
      {content}
    </SheetActions>
  ) : (
    content
  );
};
