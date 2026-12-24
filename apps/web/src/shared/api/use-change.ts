import { useMutation, useQueryClient } from '@tanstack/react-query';

// The changed data is refreshed here too, because the live connection that announces the
// change may be down. A success waits for the data on screen, so that a deleted row and its
// dialog disappear together. It drops the cached data of other screens, so that they do not
// open with old values and no save waits for them. A failure is shown at once.
export const useChangeOptions = <Input, Result>(
  mutationFn: (input: Input) => Promise<Result>,
  ...changedKeys: ReadonlyArray<ReadonlyArray<string>>
) => {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all(changedKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  return {
    mutationFn,
    onSuccess: () => {
      for (const queryKey of changedKeys) {
        queryClient.removeQueries({ queryKey, type: 'inactive' });
      }
      return refresh();
    },
    onError: () => {
      void refresh();
    },
  };
};

export const useChange = <Input, Result>(
  mutationFn: (input: Input) => Promise<Result>,
  ...changedKeys: ReadonlyArray<ReadonlyArray<string>>
) => useMutation(useChangeOptions(mutationFn, ...changedKeys));
