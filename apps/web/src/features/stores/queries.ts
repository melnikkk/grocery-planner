import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addStore, deleteStore, fetchStores, updateStore } from './api';

const storesQueryKey = queryKeys.topic('stores');

export const useStores = () =>
  useQuery({ queryKey: storesQueryKey, queryFn: ({ signal }) => fetchStores(signal) });

export const useAddStore = () => useChange(addStore, storesQueryKey);

// Lists show store names.
export const useUpdateStore = () => useChange(updateStore, storesQueryKey, queryKeys.lists);

// Products and list lines that used the store then have none.
export const useDeleteStore = () =>
  useChange(deleteStore, storesQueryKey, queryKeys.topic('products'), queryKeys.lists);
