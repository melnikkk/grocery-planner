import type { ExtraInput, ListLine, MenuLineStatus, Quantity } from '@grocery-planner/shared';
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type MutationState,
} from '@tanstack/react-query';
import { ApiClientError } from '@/shared/api/api-client-error';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange, useChangeOptions } from '@/shared/api/use-change';
import {
  addExtra,
  changeLineAmount,
  changeLineStatus,
  deleteExtra,
  fetchList,
  updateExtra,
} from './api';
import {
  statusChangeSchema,
  withStatusChanges,
  type SentStatusChange,
  type StatusChange,
} from './status-changes';

export const useList = (menuId: string) =>
  useQuery({
    queryKey: queryKeys.list(menuId),
    queryFn: ({ signal }) => fetchList(menuId, signal),
    retry: retryUnlessMissing,
  });

// A refused store means that the stores shown are out of date.
const extraKeys = (menuId: string) => [queryKeys.list(menuId), queryKeys.topic('stores')] as const;

export const useAddExtra = (menuId: string) =>
  useChange((input: ExtraInput) => addExtra(menuId, input), ...extraKeys(menuId));

export const useUpdateExtra = (menuId: string) => useChange(updateExtra, ...extraKeys(menuId));

export const useDeleteExtra = (menuId: string) => useChange(deleteExtra, queryKeys.list(menuId));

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

const statusMutationKey = (menuId: string) => ['line-status', menuId] as const;

const lineStatusMutationKey = (menuId: string, lineId: string) =>
  [...statusMutationKey(menuId), lineId] as const;

export const useChangeLineStatus = (menuId: string, lineId: string) => {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.list(menuId);
  const mutationKey = lineStatusMutationKey(menuId, lineId);
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: (change: StatusChange) => changeLineStatus(change.lineId, change.status),
    scope: lineScope(lineId),
    // A failure stays shown however long the list is left.
    gcTime: Infinity,
    // The new change replaces the finished ones, which would otherwise pile up.
    onMutate: () => {
      const cache = queryClient.getMutationCache();
      for (const change of cache.findAll({ mutationKey })) {
        if (change.state.status !== 'pending') {
          cache.remove(change);
        }
      }
    },
    onSuccess: async (saved) => {
      // An older answer on its way would bring the previous status back.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Array<ListLine>>(queryKey, (lines) =>
        lines?.map((line) => (line.id === saved.id ? saved : line)),
      );
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  return (status: MenuLineStatus): void => {
    mutate({ lineId, status });
  };
};

// A line that is gone cannot be changed again, and the refetched list shows that.
const outcomeOf = ({ status, error }: MutationState): SentStatusChange['outcome'] => {
  if (status === 'pending') {
    return 'pending';
  }
  const gone = error instanceof ApiClientError && error.status === 404;
  return status === 'error' && !gone ? 'failed' : 'settled';
};

// Reads the lines itself, so that a render never pairs a settled change with older lines.
export const useListWithChanges = (menuId: string) => {
  const { data: lines = [] } = useList(menuId);
  const changes = useMutationState({
    filters: { mutationKey: statusMutationKey(menuId) },
    select: ({ state }): Array<SentStatusChange> => {
      const change = statusChangeSchema.safeParse(state.variables);
      return change.success ? [{ ...change.data, outcome: outcomeOf(state) }] : [];
    },
  });
  return withStatusChanges(lines, changes.flat());
};
