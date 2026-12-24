import type { Product } from '@grocery-planner/shared';
import { Dialog } from '@/shared/ui/dialog';
import { toFormValues } from '../product-form-values';
import { useUpdateProduct } from '../queries';
import type { ProductFormDialogProps } from './product-dialog-props';
import { ProductForm } from './product-form';

export const EditProductDialog = ({
  product,
  stores,
  fallbackFocusRef,
  onDone,
  onCancel,
}: ProductFormDialogProps & { product: Product }) => {
  const { mutateAsync, isPending } = useUpdateProduct();
  return (
    <Dialog
      title={`Edit ${product.name}`}
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <ProductForm
        initialValues={toFormValues(product)}
        stores={stores}
        save={(input) => mutateAsync({ id: product.id, input })}
        onSaved={({ name }) => {
          onDone(`${name} was saved`);
        }}
        onCancel={onCancel}
      />
    </Dialog>
  );
};
