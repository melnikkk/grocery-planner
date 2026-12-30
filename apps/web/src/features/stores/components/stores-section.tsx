import { useRef, useState } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { AddRow } from '@/shared/ui/add-row';
import { QueryContent } from '@/shared/ui/query-content';
import { useStores } from '../queries';
import { AddStoreDialog } from '../editing/add-store-dialog';
import { StoreList } from './store-list';

export const StoresSection = () => {
  const stores = useStores();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [adding, setAdding] = useState(false);
  const { announce, liveRegion } = useAnnouncer();
  const close = (): void => {
    setAdding(false);
  };

  return (
    <section className="space-y-4">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold">
        Stores
      </h1>
      <QueryContent query={stores} name="stores">
        {(loaded) => <StoreList stores={loaded} headingRef={headingRef} announce={announce} />}
      </QueryContent>
      <AddRow
        label="Add a store"
        onOpen={() => {
          setAdding(true);
        }}
      />
      {adding && (
        <AddStoreDialog
          fallbackFocusRef={headingRef}
          onAdded={(store) => {
            close();
            announce(`${store.name} was added`);
          }}
          onCancel={close}
        />
      )}
      {liveRegion}
    </section>
  );
};
