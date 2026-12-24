import { Dialog } from '@/shared/ui/dialog';
import { emptyProduct } from '../product-form-values';
import { useAddProduct } from '../queries';
import type { ProductFormDialogProps } from './product-dialog-props';
import { ProductForm } from './product-form';

export const AddProductDialog = ({
  stores,
  fallbackFocusRef,
  onDone,
  onCancel,
}: ProductFormDialogProps) => {
  const { mutateAsync, isPending } = useAddProduct();
  return (
    <Dialog
      title="Add a product"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <ProductForm
        initialValues={emptyProduct}
        stores={stores}
        save={mutateAsync}
        onSaved={({ name }) => {
          onDone(`${name} was added`);
        }}
        onCancel={onCancel}
      />
    </Dialog>
  );
};
