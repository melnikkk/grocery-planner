import { useMutation, useQueryClient } from '@tanstack/react-query';

// The changed data is refreshed here too, because the live connection that announces the
// change may be down. A success waits for the fresh data, so that a deleted row and its
// dialog disappear together. A failure is shown at once.
export const useChange = <Input, Result>(
  mutationFn: (input: Input) => Promise<Result>,
  ...changedKeys: ReadonlyArray<ReadonlyArray<string>>
) => {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all(changedKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: () => {
      void refresh();
    },
  });
};
