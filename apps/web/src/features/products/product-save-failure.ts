import type { UseFormSetError } from 'react-hook-form';
import { ApiClientError } from '@/shared/api/api-client-error';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import type { ProductFormValues } from './product-form-values';

export const showProductSaveFailure = (
  error: unknown,
  setError: UseFormSetError<ProductFormValues>,
): void => {
  if (error instanceof ApiClientError && error.code === 'PRODUCT_NAME_TAKEN') {
    setError('name', { message: 'Another product already has this name.' }, { shouldFocus: true });
    return;
  }
  setError('root', {
    message: saveFailureMessage(error, {
      STORE_NOT_FOUND: 'Not saved. The store was deleted. Choose another one.',
      NOT_FOUND: 'Not saved. This product was deleted.',
    }),
  });
};
