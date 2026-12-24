import { productInUseDetailsSchema, type Product } from '@grocery-planner/shared';
import { ApiClientError } from '@/shared/api/api-client-error';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useDeleteProduct } from '../queries';
import type { ProductDialogProps } from './product-dialog-props';

const failureMessageOf = (error: unknown): string => {
  if (error instanceof ApiClientError && error.code === 'PRODUCT_IN_USE') {
    const details = productInUseDetailsSchema.safeParse(error.details);
    if (details.success) {
      return `Not deleted. These recipes use it: ${details.data.recipes.join(', ')}.`;
    }
  }
  return 'Not deleted. Check your connection and try again.';
};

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
      failureMessage={failureMessageOf}
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(product.id)}
      onDone={() => {
        onDone(`${product.name} was deleted`);
      }}
      onCancel={onCancel}
    />
  );
};
