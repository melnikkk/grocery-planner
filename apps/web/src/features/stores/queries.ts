import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/query-keys';
import { fetchStores } from './api';

export const useStores = () =>
  useQuery({ queryKey: queryKeys.topic('stores'), queryFn: ({ signal }) => fetchStores(signal) });
