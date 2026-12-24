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

export const useUpdateProduct = () => useChange(updateProduct, ...changedKeys);

export const useChangeProducts = () => useChange(changeProducts, ...changedKeys);

export const useDeleteProduct = () => useChange(deleteProduct, ...changedKeys);
