import { queryOptions, useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useQueryToEdit } from '@/shared/api/use-query-to-edit';
import { fetchMenu, fetchMenus } from './api';

const menusQueryKey = queryKeys.topic('menus');

export const useMenus = () =>
  useQuery({ queryKey: queryKeys.menuList, queryFn: ({ signal }) => fetchMenus(signal) });

const menuQuery = (id: string) =>
  queryOptions({
    // Named, so that no id in the address can match the key of the list.
    queryKey: [...menusQueryKey, 'menu', id],
    queryFn: ({ signal }) => fetchMenu(id, signal),
    retry: retryUnlessMissing,
  });

export const useMenu = (id: string) => useQuery(menuQuery(id));

export const useMenuToEdit = (id: string) => useQueryToEdit(menuQuery(id));
