import { productNotFoundDetailsSchema } from '@grocery-planner/shared';
import type { UseFormGetValues, UseFormSetError } from 'react-hook-form';
import { ApiClientError } from '@/shared/api/api-client-error';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import type { RecipeFormValues } from './recipe-form-values';

const missingProductIds = (error: unknown): ReadonlyArray<string> => {
  const details = productNotFoundDetailsSchema.safeParse(
    error instanceof ApiClientError ? error.details : undefined,
  );
  return details.success ? details.data.productIds : [];
};

export const showRecipeSaveFailure = (
  error: unknown,
  getValues: UseFormGetValues<RecipeFormValues>,
  setError: UseFormSetError<RecipeFormValues>,
): void => {
  const missing = new Set(missingProductIds(error));
  // Read now, because rows can be removed while the recipe is being saved.
  getValues('ingredients').forEach(({ productId }, index) => {
    if (missing.has(productId)) {
      setError(`ingredients.${index}.productId`, { message: 'This product was deleted.' });
    }
  });
  setError('root', {
    message: saveFailureMessage(error, {
      NOT_FOUND: 'Not saved. This recipe was deleted.',
      PRODUCT_NOT_FOUND:
        'Not saved. A product was deleted. Remove the marked ingredient and save again.',
    }),
  });
};
