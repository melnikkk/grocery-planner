import type { Product, Store } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { QueryContent } from '@/shared/ui/query-content';
import { useProducts } from '../queries';
import { AddProductDialog } from './add-product-dialog';
import { DeleteProductDialog } from './delete-product-dialog';
import { EditProductDialog } from './edit-product-dialog';
import { ProductList } from './product-list';

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; product: Product };

export const ProductsSection = ({ stores }: { stores: ReadonlyArray<Store> }) => {
  const products = useProducts();
  const { announce, liveRegion } = useAnnouncer();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The edited product is kept as it was, so that typed changes survive when someone else
  // changes or deletes it.
  const [open, setOpen] = useState<OpenDialog | undefined>();
  const deleting =
    open?.kind === 'delete'
      ? products.data?.find((product) => product.id === open.product.id)
      : undefined;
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
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold">
        Products
      </h1>
      <DialogTrigger
        onClick={() => {
          setOpen({ kind: 'add' });
        }}
      >
        Add product
      </DialogTrigger>
      <QueryContent query={products} name="products">
        {(loaded) => (
          <ProductList
            products={loaded}
            stores={stores}
            onEdit={(product) => {
              setOpen({ kind: 'edit', product });
            }}
            onDelete={(product) => {
              setOpen({ kind: 'delete', product });
            }}
          />
        )}
      </QueryContent>
      {open?.kind === 'add' && <AddProductDialog stores={stores} {...dialogProps} />}
      {open?.kind === 'edit' && (
        <EditProductDialog product={open.product} stores={stores} {...dialogProps} />
      )}
      {deleting !== undefined && <DeleteProductDialog product={deleting} {...dialogProps} />}
      {liveRegion}
    </section>
  );
};
