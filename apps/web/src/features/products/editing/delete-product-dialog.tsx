import { productInUseDetailsSchema, type Product } from '@grocery-planner/shared';
import { ApiClientError } from '@/shared/api/api-client-error';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useDeleteProduct } from '../mutations';
import type { ProductDialogProps } from '../product-dialog-props';

const failureMessageOf = (error: unknown): string => {
  if (error instanceof ApiClientError && error.code === 'PRODUCT_IN_USE') {
    const details = productInUseDetailsSchema.safeParse(error.details);
    if (details.success) {
      const { recipes, people } = details.data;
      return [
        'Not deleted.',
        recipes.length > 0 && `These recipes use it: ${recipes.join(', ')}.`,
        people.length > 0 && `These people are allergic to it or dislike it: ${people.join(', ')}.`,
      ]
        .filter(Boolean)
        .join(' ');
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
