import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addProduct, changeProducts, deleteProduct, fetchProducts, updateProduct } from './api';

const productsQueryKey = queryKeys.topic('products');

// Stores include how many products use them, and recipes show product names.
const changedKeys = [productsQueryKey, queryKeys.topic('stores'), queryKeys.topic('recipes')];

export const useProducts = () =>
  useQuery({ queryKey: productsQueryKey, queryFn: ({ signal }) => fetchProducts(signal) });

export const useAddProduct = () => useChange(addProduct, ...changedKeys);

// Lists copy the details of their products.
const editedKeys = [...changedKeys, queryKeys.lists];

export const useUpdateProduct = () => useChange(updateProduct, ...editedKeys);

export const useChangeProducts = () => useChange(changeProducts, ...editedKeys);

// The extras of a deleted product stay on their lists as one-off items.
export const useDeleteProduct = () => useChange(deleteProduct, ...editedKeys);
