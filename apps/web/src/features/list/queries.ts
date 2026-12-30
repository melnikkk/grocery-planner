import { useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { fetchList } from './api';

export const useList = (menuId: string) =>
  useQuery({
    queryKey: queryKeys.list(menuId),
    queryFn: ({ signal }) => fetchList(menuId, signal),
    retry: retryUnlessMissing,
  });
