interface Change<Value> {
  variables: Value | undefined;
  isPending: boolean;
  isError: boolean;
}

// What a field shows while its change is being saved or after it failed. A request that
// timed out can still have been saved, which the refetched value shows.
export const unsavedChange = <Value>(
  { variables, isPending, isError }: Change<Value>,
  saved: Value,
): { failed: boolean; shown: Value } => {
  const failed = isError && variables !== saved;
  const shown = (isPending || failed) && variables !== undefined ? variables : saved;
  return { failed, shown };
};
