import { useRef } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { QueryContent } from '@/shared/ui/query-content';
import { useAddStore, useStores } from '../queries';
import { StoreForm } from './store-form';
import { StoreList } from './store-list';

export const StoresSection = () => {
  const stores = useStores();
  const { mutateAsync: addStore } = useAddStore();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { announce, liveRegion } = useAnnouncer();

  return (
    <section className="space-y-4">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold">
        Stores
      </h1>
      <QueryContent query={stores} name="stores">
        {(loaded) => <StoreList stores={loaded} headingRef={headingRef} announce={announce} />}
      </QueryContent>
      <StoreForm
        label="Add a store"
        submitLabel="Add store"
        save={addStore}
        onSaved={(store) => {
          announce(`${store.name} was added`);
        }}
      />
      {liveRegion}
    </section>
  );
};
