import type { Product, Store } from '@grocery-planner/shared';
import { Plus } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { Button } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { FloatingAction } from '@/shared/ui/floating-action';
import { QueryContent } from '@/shared/ui/query-content';
import { useProducts } from '../queries';
import { useStoreFilter } from '../use-store-filter';
import { AddProductDialog } from './add-product-dialog';
import { DeleteProductDialog } from './delete-product-dialog';
import { EditProductDialog } from './edit-product-dialog';
import { ProductList } from './product-list';
import { ProductSearch } from './product-search';
import { ProductSelection } from './product-selection';
import { StoreFilter } from './store-filter';

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; product: Product };

interface ProductsSectionProps {
  stores: ReadonlyArray<Store>;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export const ProductsSection = ({ stores, headingRef }: ProductsSectionProps) => {
  const products = useProducts();
  const { announce, liveRegion } = useAnnouncer();
  // The edited product is kept as it was, so that typed changes survive when someone else
  // changes or deletes it.
  const [open, setOpen] = useState<OpenDialog | undefined>();
  const [selecting, setSelecting] = useState(false);
  const [search, setSearch] = useState('');
  const { chosen: storeId, inStore } = useStoreFilter();
  // The open product as it is now, which there is none of once someone else has deleted it.
  const current =
    open === undefined || open.kind === 'add'
      ? undefined
      : products.data?.find((product) => product.id === open.product.id);
  const close = (): void => {
    setOpen(undefined);
  };
  const dialogProps = {
    fallbackFocusRef: headingRef,
    onCancel: close,
    onDone: (announcement: string): void => {
      close();
      announce(announcement);
    },
  };

  return (
    <section className="space-y-4">
      <div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSelecting(!selecting);
          }}
        >
          {selecting ? 'Stop selecting' : 'Select several'}
        </Button>
      </div>
      <StoreFilter stores={stores} chosen={storeId} />
      <QueryContent query={products} name="products">
        {(loaded) => (
          <ProductSearch products={loaded} search={search} onSearchChange={setSearch}>
            {(found) => {
              const shown = inStore(found);
              return (
                <>
                  {found.length > 0 && shown.length === 0 && (
                    <p className="text-muted-foreground">No products here.</p>
                  )}
                  {selecting ? (
                    <ProductSelection
                      products={loaded}
                      found={shown}
                      stores={stores}
                      fallbackFocusRef={headingRef}
                      announce={announce}
                    />
                  ) : (
                    <ProductList
                      products={shown}
                      stores={stores}
                      onOpen={(product) => {
                        setOpen({ kind: 'edit', product });
                      }}
                    />
                  )}
                </>
              );
            }}
          </ProductSearch>
        )}
      </QueryContent>
      {/* While selecting, it would only cover rows that are there to be ticked. */}
      {!selecting && (
        <FloatingAction>
          <DialogTrigger
            size="floating"
            onClick={() => {
              setOpen({ kind: 'add' });
            }}
          >
            <Plus aria-hidden className="size-5" />
            Add product
          </DialogTrigger>
        </FloatingAction>
      )}
      {open?.kind === 'add' && (
        <AddProductDialog storeId={storeId} stores={stores} {...dialogProps} />
      )}
      {open?.kind === 'edit' && (
        <EditProductDialog
          product={open.product}
          stores={stores}
          onDelete={() => {
            if (current === undefined) {
              dialogProps.onDone(`${open.product.name} was already deleted`);
            } else {
              setOpen({ kind: 'delete', product: open.product });
            }
          }}
          {...dialogProps}
        />
      )}
      {open?.kind === 'delete' && current !== undefined && (
        <DeleteProductDialog product={current} {...dialogProps} />
      )}
      {liveRegion}
    </section>
  );
};
