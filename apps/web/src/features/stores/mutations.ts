import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addStore, deleteStore, updateStore } from './api';

const storesQueryKey = queryKeys.topic('stores');

export const useAddStore = () => useChange(addStore, storesQueryKey);

// Lists show store names.
export const useUpdateStore = () => useChange(updateStore, storesQueryKey, queryKeys.lists);

// Products and list lines that used the store then have none.
export const useDeleteStore = () =>
  useChange(deleteStore, storesQueryKey, queryKeys.topic('products'), queryKeys.lists);
