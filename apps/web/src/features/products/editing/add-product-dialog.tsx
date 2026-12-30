import { Dialog } from '@/shared/ui/dialog';
import { useAddProduct } from '../mutations';
import type { ProductFormDialogProps } from '../product-dialog-props';
import { emptyProduct } from '../product-form-values';
import { ProductForm } from './product-form';

export const AddProductDialog = ({
  storeId,
  stores,
  fallbackFocusRef,
  onDone,
  onCancel,
}: ProductFormDialogProps & { storeId: string | null }) => {
  const { mutateAsync, isPending } = useAddProduct();
  return (
    <Dialog
      title="Add a product"
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <ProductForm
        initialValues={{
          ...emptyProduct,
          storeId: stores.find((store) => store.id === storeId)?.id ?? '',
        }}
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
