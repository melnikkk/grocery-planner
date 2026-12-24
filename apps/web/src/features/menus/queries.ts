import type { DishInput } from '@grocery-planner/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange, useChangeOptions } from '@/shared/api/use-change';
import {
  addDish,
  addMenu,
  changeDishPortions,
  deleteMenu,
  fetchMenu,
  fetchMenus,
  removeDish,
} from './api';

const menusQueryKey = queryKeys.topic('menus');

export const useMenus = () =>
  useQuery({ queryKey: menusQueryKey, queryFn: ({ signal }) => fetchMenus(signal) });

export const useMenu = (id: string) =>
  useQuery({
    queryKey: [...menusQueryKey, id],
    queryFn: ({ signal }) => fetchMenu(id, signal),
    retry: retryUnlessMissing,
  });

export const useAddMenu = () => useChange(addMenu, menusQueryKey);

export const useDeleteMenu = () => useChange(deleteMenu, menusQueryKey);

// A refused recipe means that the recipes shown are out of date.
export const useAddDish = (menuId: string) =>
  useChange(
    (input: DishInput) => addDish(menuId, input),
    menusQueryKey,
    queryKeys.topic('recipes'),
  );

// The scope sends the changes of one dish in the order they were made.
export const useChangeDishPortions = (menuId: string, dishId: string) =>
  useMutation({
    ...useChangeOptions(
      (portions: number) => changeDishPortions(menuId, dishId, portions),
      menusQueryKey,
    ),
    scope: { id: `dish-portions-${dishId}` },
  });

export const useRemoveDish = (menuId: string, dishId: string) =>
  useChange(() => removeDish(menuId, dishId), menusQueryKey);
