import type { Product } from '@grocery-planner/shared';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useDeleteProduct } from '../queries';
import type { ProductDialogProps } from './product-dialog-props';

export const DeleteProductDialog = ({
  product,
  fallbackFocusRef,
  onDone,
  onCancel,
}: ProductDialogProps & { product: Product }) => {
  const { mutateAsync } = useDeleteProduct();
  return (
    <ConfirmDialog
      title={`Delete ${product.name}?`}
      description="It will be deleted for everyone in the household."
      confirmLabel="Delete"
      failureMessage="Not deleted. Check your connection and try again."
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(product.id)}
      onDone={() => {
        onDone(`${product.name} was deleted`);
      }}
      onCancel={onCancel}
    />
  );
};
