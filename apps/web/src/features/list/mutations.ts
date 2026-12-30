import type {
  ItemSave,
  ListLine,
  OneOffInput,
  ProductExtraInput,
  ProductExtrasInput,
  Quantity,
} from '@grocery-planner/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { productChangeKeys, queryKeys } from '@/shared/api/query-keys';
import { useChange, useChangeOptions } from '@/shared/api/use-change';
import {
  addAsProduct,
  addListItem,
  addMissingProducts,
  changeLineAmount,
  changeLineExtra,
  deleteOneOff,
  saveToProducts,
  updateOneOff,
} from './api';

// A refused store or product means that the ones shown are out of date. A success does not
// wait for them, so that saving works while they cannot be loaded.
const useSaveItem = <Input, Result>(
  mutationFn: (input: Input) => Promise<Result>,
  menuId: string,
) => {
  const queryClient = useQueryClient();
  const options = useChangeOptions(mutationFn, queryKeys.list(menuId));
  return useMutation({
    ...options,
    onError: () => {
      options.onError();
      void queryClient.invalidateQueries({ queryKey: queryKeys.topic('stores') });
      void queryClient.invalidateQueries({ queryKey: queryKeys.topic('products') });
    },
  });
};

export const useAddListItem = (menuId: string) =>
  useSaveItem((input: OneOffInput | ProductExtraInput) => addListItem(menuId, input), menuId);

export const useAddMissingProducts = (menuId: string) =>
  useSaveItem((input: ProductExtrasInput) => addMissingProducts(menuId, input), menuId);

export const useUpdateOneOff = (menuId: string) => useSaveItem(updateOneOff, menuId);

export const useDeleteOneOff = (menuId: string) => useChange(deleteOneOff, queryKeys.list(menuId));

// For the changes of a list that can also create a product.
const useProductSave = <Input, Result>(
  mutationFn: (input: Input) => Promise<Result>,
  menuId: string,
) => useChange(mutationFn, queryKeys.list(menuId), ...productChangeKeys);

export const useAddAsProduct = (menuId: string) =>
  useProductSave((input: OneOffInput) => addAsProduct(menuId, input), menuId);

export const useSaveToProducts = (menuId: string, lineId: string) =>
  useProductSave((save: ItemSave) => saveToProducts(lineId, save), menuId);

// Sends the changes of one line in the order they were made.
export const lineScope = (lineId: string) => ({ id: `line-${lineId}` });

export const useChangeLineAmount = (menuId: string, lineId: string) =>
  useMutation({
    ...useChangeOptions(
      (quantity: Quantity | null) => changeLineAmount(lineId, quantity),
      queryKeys.list(menuId),
    ),
    scope: lineScope(lineId),
  });

export const useChangeLineExtra = (menuId: string, lineId: string) => {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.list(menuId);
  const options = useChangeOptions(
    (extra: { quantity: Quantity | null } | null) => changeLineExtra(lineId, extra),
    queryKey,
  );
  return useMutation({
    ...options,
    onSuccess: async (saved) => {
      if (saved === null) {
        await queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData<Array<ListLine>>(queryKey, (lines) =>
          lines?.filter(({ id }) => id !== lineId),
        );
      }
      await options.onSuccess();
    },
    scope: lineScope(lineId),
  });
};
