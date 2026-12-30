import type { Product } from '@grocery-planner/shared';
import { Dialog } from '@/shared/ui/dialog';
import { SheetDangerAction } from '@/shared/ui/sheet-danger-action';
import { useUpdateProduct } from '../mutations';
import type { ProductFormDialogProps } from '../product-dialog-props';
import { toFormValues } from '../product-form-values';
import { ProductForm } from './product-form';

export const EditProductDialog = ({
  product,
  stores,
  fallbackFocusRef,
  onDone,
  onCancel,
  onDelete,
}: ProductFormDialogProps & { product: Product; onDelete: () => void }) => {
  const { mutateAsync, isPending } = useUpdateProduct();
  return (
    <Dialog
      title={product.name}
      placement="bottom"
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
      <SheetDangerAction disabled={isPending} onClick={onDelete}>
        Delete product
      </SheetDangerAction>
    </Dialog>
  );
};
