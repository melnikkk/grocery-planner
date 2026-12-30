import type { Product } from '@grocery-planner/shared';
import { countText } from '@/shared/count-text';
import { Dialog } from '@/shared/ui/dialog';
import { useChangeProducts } from '../mutations';
import type { ProductFormDialogProps } from '../product-dialog-props';
import { BulkChangeForm } from './bulk-change-form';

export const ChangeProductsDialog = ({
  products,
  stores,
  fallbackFocusRef,
  onDone,
  onCancel,
}: ProductFormDialogProps & { products: ReadonlyArray<Product> }) => {
  const { mutateAsync, isPending } = useChangeProducts();
  const label = countText(products.length, 'product');
  return (
    <Dialog
      title={`Change ${label}`}
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <BulkChangeForm
        stores={stores}
        save={(change) => mutateAsync({ ...change, productIds: products.map(({ id }) => id) })}
        onSaved={() => {
          onDone(`${label} changed`);
        }}
        onCancel={onCancel}
      />
    </Dialog>
  );
};
