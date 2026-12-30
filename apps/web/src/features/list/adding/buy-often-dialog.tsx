import type { ListLine, Product, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { RefObject } from 'react';
import { countText } from '@/shared/count-text';
import { Dialog } from '@/shared/ui/dialog';
import { QueryContent } from '@/shared/ui/query-content';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { viewedTarget } from '../group-targets';
import { listedProductIds } from './product-lines';
import { useAddMissingProducts } from '../mutations';
import { BuyOftenForm } from './buy-often-form';

export interface BuyOftenDialogProps {
  menuId: string;
  lines: ReadonlyArray<ListLine>;
  stores: ReadonlyArray<Store>;
  products: UseQueryResult<ReadonlyArray<Product>>;
  // The key of the group being viewed, or null for every group.
  viewed: string | null;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  onClose: () => void;
}

export const BuyOftenDialog = ({
  menuId,
  lines,
  stores,
  products,
  viewed,
  fallbackFocusRef,
  announce,
  onClose,
}: BuyOftenDialogProps) => {
  const { mutate, isPending, error } = useAddMissingProducts(menuId);

  return (
    <Dialog
      title="Buy often"
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      <SheetActions busy={isPending} onCancel={onClose}>
        <QueryContent query={products} name="products">
          {(loaded) => (
            <BuyOftenForm
              products={loaded.filter(({ buyOften }) => buyOften)}
              listed={listedProductIds(lines)}
              stores={stores}
              busy={isPending}
              failure={error}
              onAdd={(productIds) => {
                mutate(
                  { productIds, group: viewedTarget(viewed, stores) },
                  {
                    onSuccess: () => {
                      announce(`Added ${countText(productIds.length, 'product')}`);
                      onClose();
                    },
                  },
                );
              }}
            />
          )}
        </QueryContent>
      </SheetActions>
    </Dialog>
  );
};
