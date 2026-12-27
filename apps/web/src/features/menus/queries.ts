import type { DishChange, DishInput, MenuCopy } from '@grocery-planner/shared';
import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange, useChangeOptions } from '@/shared/api/use-change';
import { useQueryToEdit } from '@/shared/api/use-query-to-edit';
import {
  addDish,
  addMenu,
  changeDish,
  copyMenu,
  deleteMenu,
  fetchMenu,
  fetchMenus,
  removeDish,
  updateMenu,
} from './api';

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

export const useAddMenu = () => useChange(addMenu, menusQueryKey);

export const useCopyMenu = (id: string) =>
  useChange((input: MenuCopy) => copyMenu(id, input), menusQueryKey);

// New dates can bring the list up to date.
export const useUpdateMenu = (id: string) =>
  useChange(updateMenu, menusQueryKey, queryKeys.list(id));

export const useDeleteMenu = () => useChange(deleteMenu, menusQueryKey);

// A refused recipe means that the recipes shown are out of date.
export const useAddDish = () =>
  useChange(
    ({ menuId, input }: { menuId: string; input: DishInput }) => addDish(menuId, input),
    menusQueryKey,
    queryKeys.topic('recipes'),
    queryKeys.lists,
  );

// Each field has its own mutation, so that one failure does not hide another change. The
// shared scope sends the changes of one dish in the order they were made.
const useChangeDish = <Value>(
  menuId: string,
  dishId: string,
  toChange: (value: Value) => DishChange,
  ...changedKeys: ReadonlyArray<ReadonlyArray<string>>
) =>
  useMutation({
    ...useChangeOptions(
      (value: Value) => changeDish(menuId, dishId, toChange(value)),
      menusQueryKey,
      ...changedKeys,
    ),
    scope: { id: `dish-${dishId}` },
  });

export const useChangeDishPortions = (menuId: string, dishId: string) =>
  useChangeDish(menuId, dishId, (portions: number) => ({ portions }), queryKeys.list(menuId));

export const useChangeDishDay = (menuId: string, dishId: string) =>
  useChangeDish(menuId, dishId, (day: string | null) => ({ day }));

export const useRemoveDish = (menuId: string, dishId: string) =>
  useChange(() => removeDish(menuId, dishId), menusQueryKey, queryKeys.list(menuId));
