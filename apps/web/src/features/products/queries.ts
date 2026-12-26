import { useQuery } from '@tanstack/react-query';
import { productChangeKeys, queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addProduct, changeProducts, deleteProduct, fetchProducts, updateProduct } from './api';

export const useProducts = () =>
  useQuery({
    queryKey: queryKeys.topic('products'),
    queryFn: ({ signal }) => fetchProducts(signal),
  });

export const useAddProduct = () => useChange(addProduct, ...productChangeKeys);

// Lists copy the details of their products.
const editedKeys = [...productChangeKeys, queryKeys.lists];

export const useUpdateProduct = () => useChange(updateProduct, ...editedKeys);

export const useChangeProducts = () => useChange(changeProducts, ...editedKeys);

// The extras of a deleted product stay on their lists as one-off items.
export const useDeleteProduct = () => useChange(deleteProduct, ...editedKeys);
