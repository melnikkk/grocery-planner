import type { Product, Store } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { toggled } from '@/shared/toggled';
import { Button } from '@/shared/ui/button';
import { CheckRow } from '@/shared/ui/check-row';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { ProductSummary } from '../browsing/product-summary';
import { ChangeProductsDialog } from './change-products-dialog';

interface ProductSelectionProps {
  products: ReadonlyArray<Product>;
  found: ReadonlyArray<Product>;
  stores: ReadonlyArray<Store>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
}

export const ProductSelection = ({
  products,
  found,
  stores,
  fallbackFocusRef,
  announce,
}: ProductSelectionProps) => {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [changing, setChanging] = useState(false);
  // Taken from all products, so that a search does not drop what was selected earlier.
  const selected = products.filter((product) => selectedIds.has(product.id));

  return (
    <>
      <div
        data-sticky-bar="selection"
        className="sticky top-(--search-bar-bottom) z-10 flex flex-wrap items-center gap-3 bg-background py-2"
      >
        <output className="mr-auto">{selected.length} selected</output>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSelectedIds(new Set([...selectedIds, ...found.map((product) => product.id)]));
          }}
        >
          Select all
        </Button>
        <DialogTrigger
          disabled={selected.length === 0}
          onClick={() => {
            setChanging(true);
          }}
        >
          Change
        </DialogTrigger>
      </div>
      <ul className="divide-y border-y empty:hidden">
        {found.map((product) => (
          <CheckRow
            key={product.id}
            checked={selectedIds.has(product.id)}
            onChange={() => {
              setSelectedIds(toggled(selectedIds, product.id));
            }}
          >
            <ProductSummary product={product} stores={stores} />
          </CheckRow>
        ))}
      </ul>
      {changing && (
        <ChangeProductsDialog
          products={selected}
          stores={stores}
          fallbackFocusRef={fallbackFocusRef}
          onDone={(announcement) => {
            setChanging(false);
            setSelectedIds(new Set());
            announce(announcement);
          }}
          onCancel={() => {
            setChanging(false);
          }}
        />
      )}
    </>
  );
};
