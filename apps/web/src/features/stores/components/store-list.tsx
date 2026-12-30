import type { ListedStore, Store } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { OpenRow } from '@/shared/ui/open-row';
import { DeleteStoreDialog } from '../editing/delete-store-dialog';
import { EditStoreDialog } from '../editing/edit-store-dialog';

type OpenDialog = { kind: 'edit' | 'delete'; store: Store };

interface StoreListProps {
  stores: ReadonlyArray<ListedStore>;
  headingRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
}

export const StoreList = ({ stores, headingRef, announce }: StoreListProps) => {
  // The edited store is kept as it was, so that the typed name survives when someone
  // else deletes the store.
  const [open, setOpen] = useState<OpenDialog | undefined>();
  const deleting =
    open?.kind === 'delete' ? stores.find((store) => store.id === open.store.id) : undefined;
  const close = (): void => {
    setOpen(undefined);
  };

  return (
    <>
      {stores.length === 0 ? (
        <p className="text-muted-foreground">
          No stores yet. Add the places where you shop, so that the shopping list can be split
          between them.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {stores.map((store) => (
            <OpenRow
              key={store.id}
              onOpen={() => {
                setOpen({ kind: 'edit', store });
              }}
            >
              <span className="font-medium">{store.name}</span>
            </OpenRow>
          ))}
        </ul>
      )}
      {open?.kind === 'edit' && (
        <EditStoreDialog
          store={open.store}
          fallbackFocusRef={headingRef}
          onRenamed={(store) => {
            close();
            announce(`${open.store.name} was renamed to ${store.name}`);
          }}
          onDelete={() => {
            if (stores.some((store) => store.id === open.store.id)) {
              setOpen({ kind: 'delete', store: open.store });
            } else {
              close();
              announce(`${open.store.name} was already deleted`);
            }
          }}
          onCancel={close}
        />
      )}
      {deleting !== undefined && (
        <DeleteStoreDialog
          key={deleting.id}
          store={deleting}
          fallbackFocusRef={headingRef}
          onDeleted={() => {
            close();
            announce(`${deleting.name} was deleted`);
          }}
          onCancel={close}
        />
      )}
    </>
  );
};
