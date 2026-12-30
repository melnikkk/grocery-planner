import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/query-keys';
import { fetchProducts } from './api';

export const useProducts = () =>
  useQuery({
    queryKey: queryKeys.topic('products'),
    queryFn: ({ signal }) => fetchProducts(signal),
  });
