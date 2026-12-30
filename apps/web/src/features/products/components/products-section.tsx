import type { Product, Store } from '@grocery-planner/shared';
import { Plus } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { Button } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { FloatingAction } from '@/shared/ui/floating-action';
import { NameSearchField } from '@/shared/ui/name-search-field';
import { NameSearchResults } from '@/shared/ui/name-search-results';
import { QueryContent } from '@/shared/ui/query-content';
import { SafeAreaCover } from '@/shared/ui/safe-area-cover';
import { ProductList } from '../browsing/product-list';
import { StoreFilter } from '../browsing/store-filter';
import { useStoreFilter } from '../browsing/use-store-filter';
import { ProductSelection } from '../bulk-editing/product-selection';
import { AddProductDialog } from '../editing/add-product-dialog';
import { DeleteProductDialog } from '../editing/delete-product-dialog';
import { EditProductDialog } from '../editing/edit-product-dialog';
import { noProductsMessage } from '../no-products-message';
import { useProducts } from '../queries';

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
  const searchBarRef = useRef<HTMLDivElement>(null);
  const aboveResultsRef = useRef<HTMLDivElement>(null);
  const { chosen: storeId, inStore } = useStoreFilter();
  // The open product as it is now, which there is none of once someone else has deleted it.
  const current =
    open === undefined || open.kind === 'add'
      ? undefined
      : products.data?.find((product) => product.id === open.product.id);
  const close = (): void => {
    setOpen(undefined);
  };
  // Scrolls back to where the results start, when the page is scrolled past it.
  const searchFor = (text: string): void => {
    setSearch(text);
    const bar = searchBarRef.current?.getBoundingClientRect();
    const above = aboveResultsRef.current?.getBoundingClientRect();
    if (bar && above) {
      document.documentElement.scrollTop += Math.min(0, above.bottom - bar.bottom);
    }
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
    <section className="flex flex-col gap-3">
      {products.data !== undefined && products.data.length > 0 && (
        <>
          <SafeAreaCover />
          <div
            ref={searchBarRef}
            data-sticky-bar="search"
            className="sticky top-[env(safe-area-inset-top)] z-10 -mx-6 -my-2 h-(--search-bar-height) bg-background px-6 py-2"
          >
            <NameSearchField noun="product" search={search} onSearchChange={searchFor} />
          </div>
        </>
      )}
      <StoreFilter stores={stores} chosen={storeId} />
      <div ref={aboveResultsRef}>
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
      <QueryContent query={products} name="products">
        {(loaded) => (
          <NameSearchResults
            items={loaded}
            noun="product"
            emptyMessage={noProductsMessage}
            search={search}
          >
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
          </NameSearchResults>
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
