import type { ListedStore, Store } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { ListRow } from '@/shared/ui/list-row';
import { DeleteStoreDialog } from './delete-store-dialog';
import { RenameStoreDialog } from './rename-store-dialog';

interface StoreListProps {
  stores: ReadonlyArray<ListedStore>;
  headingRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
}

export const StoreList = ({ stores, headingRef, announce }: StoreListProps) => {
  // The renamed store is kept as it was, so that the typed name survives when someone
  // else deletes the store.
  const [renaming, setRenaming] = useState<Store | undefined>();
  const [deletingId, setDeletingId] = useState<string | undefined>();
  const deleting = stores.find((store) => store.id === deletingId);
  const closeDialogs = (): void => {
    setRenaming(undefined);
    setDeletingId(undefined);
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
            <ListRow
              key={store.id}
              editLabel={`Rename ${store.name}`}
              onEdit={() => {
                setRenaming(store);
              }}
              deleteLabel={`Delete ${store.name}`}
              onDelete={() => {
                setDeletingId(store.id);
              }}
            >
              <p className="font-medium">{store.name}</p>
            </ListRow>
          ))}
        </ul>
      )}
      {renaming !== undefined && (
        <RenameStoreDialog
          store={renaming}
          fallbackFocusRef={headingRef}
          onRenamed={(store) => {
            closeDialogs();
            announce(`${renaming.name} was renamed to ${store.name}`);
          }}
          onCancel={closeDialogs}
        />
      )}
      {deleting !== undefined && (
        <DeleteStoreDialog
          key={deleting.id}
          store={deleting}
          fallbackFocusRef={headingRef}
          onDeleted={() => {
            closeDialogs();
            announce(`${deleting.name} was deleted`);
          }}
          onCancel={closeDialogs}
        />
      )}
    </>
  );
};
