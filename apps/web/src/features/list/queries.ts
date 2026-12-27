import type {
  ItemSave,
  ListLine,
  OneOffInput,
  ProductExtraInput,
  ProductExtrasInput,
  Quantity,
} from '@grocery-planner/shared';
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type MutationCache,
  type MutationState,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiClientError } from '@/shared/api/api-client-error';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { productChangeKeys, queryKeys } from '@/shared/api/query-keys';
import { useChange, useChangeOptions } from '@/shared/api/use-change';
import {
  addAsProduct,
  addListItem,
  addMissingProducts,
  changeLine,
  changeLineAmount,
  changeLineExtra,
  deleteOneOff,
  fetchList,
  saveToProducts,
  updateOneOff,
} from './api';
import {
  aspectOf,
  changeRequestOf,
  hasEdit,
  sentEditSchema,
  withLineChanges,
  withSavedLine,
  type LineEdit,
  type SentEdit,
  type TrackedEdit,
} from './line-changes';

export const useList = (menuId: string) =>
  useQuery({
    queryKey: queryKeys.list(menuId),
    queryFn: ({ signal }) => fetchList(menuId, signal),
    retry: retryUnlessMissing,
  });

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
const lineScope = (lineId: string) => ({ id: `line-${lineId}` });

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

const editsMutationKey = (menuId: string) => ['line-changes', menuId] as const;

const lineEditsMutationKey = (menuId: string, lineId: string) =>
  [...editsMutationKey(menuId), lineId] as const;

const removeFinished = (
  cache: MutationCache,
  mutationKey: ReadonlyArray<string>,
  isObsolete: (sent: SentEdit) => boolean,
): void => {
  for (const mutation of cache.findAll({ mutationKey })) {
    const sent = sentEditSchema.safeParse(mutation.state.variables);
    if (mutation.state.status !== 'pending' && sent.success && isObsolete(sent.data)) {
      cache.remove(mutation);
    }
  }
};

// For the changes that are shown at once: ticks, marks and moves.
export const useChangeLine = (menuId: string, lineId: string) => {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.list(menuId);
  const mutationKey = lineEditsMutationKey(menuId, lineId);
  // The latest change replaces the finished ones of its sort, so that none of them comes back.
  const removeReplaced = ({ edit }: SentEdit): void => {
    removeFinished(
      queryClient.getMutationCache(),
      mutationKey,
      (earlier) => aspectOf(earlier.edit) === aspectOf(edit),
    );
  };
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: (sent: SentEdit) => changeLine(sent.lineId, changeRequestOf(sent.edit)),
    scope: lineScope(lineId),
    // A failure stays shown however long the list is left.
    gcTime: Infinity,
    onMutate: removeReplaced,
    onSuccess: async (saved, sent) => {
      // An older answer on its way would bring the previous line back.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Array<ListLine>>(
        queryKey,
        (lines) => lines && withSavedLine(lines, sent, saved),
      );
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
      // A refused store means that the stores shown are out of date.
      void queryClient.invalidateQueries({ queryKey: queryKeys.topic('stores') });
    },
    // An earlier change can have finished while this one was waiting for it.
    onSettled: (_saved, _error, sent) => {
      removeReplaced(sent);
    },
  });
  return (edit: LineEdit): void => {
    mutate({ lineId, edit });
  };
};

export const useDismissMove = (menuId: string, lineId: string) => {
  const cache = useQueryClient().getMutationCache();
  return (): void => {
    removeFinished(cache, lineEditsMutationKey(menuId, lineId), ({ edit }) => 'group' in edit);
  };
};

// A line that is gone cannot be changed again, and the refetched list shows that.
const outcomeOf = ({ status, error }: MutationState): TrackedEdit['outcome'] => {
  if (status === 'pending') {
    return 'pending';
  }
  if (status !== 'error') {
    return 'settled';
  }
  if (error instanceof ApiClientError && error.status === 404) {
    return 'settled';
  }
  return error instanceof ApiClientError && error.code === 'STORE_NOT_FOUND' ? 'refused' : 'failed';
};

// Reads the lines itself, so that a render never pairs a settled change with older lines.
export const useListWithChanges = (menuId: string) => {
  const cache = useQueryClient().getMutationCache();
  const { data: lines } = useList(menuId);
  const changes = useMutationState({
    filters: { mutationKey: editsMutationKey(menuId) },
    select: ({ state }): Array<TrackedEdit> => {
      const sent = sentEditSchema.safeParse(state.variables);
      return sent.success ? [{ ...sent.data, outcome: outcomeOf(state) }] : [];
    },
  });

  // A change that was saved after all is done with. Otherwise it would come back as not saved
  // when someone else changes the line, and a retry would undo that.
  useEffect(() => {
    removeFinished(cache, editsMutationKey(menuId), ({ lineId, edit }) =>
      (lines ?? []).some((line) => line.id === lineId && hasEdit(line, edit)),
    );
  }, [cache, menuId, lines, changes]);

  return withLineChanges(lines ?? [], changes.flat());
};
