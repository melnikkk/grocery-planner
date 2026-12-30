import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/query-keys';
import { fetchEaters } from './api';

export const useEaters = () =>
  useQuery({
    queryKey: queryKeys.topic('restrictions'),
    queryFn: ({ signal }) => fetchEaters(signal),
  });
