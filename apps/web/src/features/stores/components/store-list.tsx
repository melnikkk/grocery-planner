import type { Store } from '@grocery-planner/shared';
import { Pencil, X } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog';
import { DeleteStoreDialog } from './delete-store-dialog';
import { RenameStoreDialog } from './rename-store-dialog';

interface StoreListProps {
  stores: ReadonlyArray<Store>;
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
            <li key={store.id} className="flex min-h-16 items-center gap-1 py-2">
              <p className="min-w-0 flex-1 font-medium break-words">{store.name}</p>
              <DialogTrigger
                variant="ghost"
                size="icon"
                aria-label={`Rename ${store.name}`}
                onClick={() => {
                  setRenaming(store);
                }}
              >
                <Pencil aria-hidden className="size-5" />
              </DialogTrigger>
              <DialogTrigger
                variant="ghost"
                size="icon"
                aria-label={`Delete ${store.name}`}
                onClick={() => {
                  setDeletingId(store.id);
                }}
              >
                <X aria-hidden className="size-5" />
              </DialogTrigger>
            </li>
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
