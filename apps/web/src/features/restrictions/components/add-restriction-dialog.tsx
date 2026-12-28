import { restrictionTypes, type Eater, type Product } from '@grocery-planner/shared';
import { useState } from 'react';
import { ProductPicker } from '@/features/products/components/product-picker';
import { useProducts } from '@/features/products/queries';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { focusOnMount } from '@/shared/ui/focus-on-mount';
import { FocusedAlert } from '@/shared/ui/focused-alert';
import { QueryContent } from '@/shared/ui/query-content';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { useAddRestriction } from '../queries';
import { typeNames } from '../type-names';
import type { RestrictionDialogProps } from './restriction-dialog-props';

export const AddRestrictionDialog = ({
  eater,
  fallbackFocusRef,
  onDone,
  onCancel,
}: RestrictionDialogProps & { eater: Eater }) => {
  const products = useProducts();
  const { mutate, isPending, error } = useAddRestriction();
  const [search, setSearch] = useState('');
  const [product, setProduct] = useState<Product>();

  return (
    <Dialog
      title={product === undefined ? `Add for ${eater.name}` : `${eater.name}: ${product.name}`}
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <SheetActions busy={isPending} onCancel={onCancel}>
        {product === undefined ? (
          <QueryContent query={products} name="products">
            {(loaded) => (
              <ProductPicker
                products={loaded}
                addedIds={new Set(eater.restrictions.map((added) => added.product.id))}
                search={search}
                onSearchChange={setSearch}
                onPick={setProduct}
              />
            )}
          </QueryContent>
        ) : (
          restrictionTypes.map((type, index) => (
            <Button
              key={type}
              // The chosen product went, and the focus with it.
              ref={index === 0 ? focusOnMount : undefined}
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                mutate(
                  { eater: { kind: eater.kind, id: eater.id }, productId: product.id, type },
                  {
                    onSuccess: () => {
                      onDone(`${product.name} was added for ${eater.name}`);
                    },
                  },
                );
              }}
            >
              {typeNames[type]}
            </Button>
          ))
        )}
        {error !== null && (
          <FocusedAlert>
            {saveFailureMessage(error, {
              RESTRICTION_EXISTS: `Not saved. ${eater.name} already has an entry for this product.`,
              EATER_NOT_FOUND: 'Not saved. This person was removed.',
              PRODUCT_NOT_FOUND: 'Not saved. This product was deleted.',
            })}
          </FocusedAlert>
        )}
      </SheetActions>
    </Dialog>
  );
};
