import { useQuery, type UseQueryOptions } from '@tanstack/react-query';

// A form copies the record once, so it must not start from an older cached answer.
export const useQueryToEdit = <Data>({
  queryKey,
  ...query
}: UseQueryOptions<Data, Error, Data, Array<string>>) =>
  useQuery({ ...query, queryKey: [...queryKey, 'edit'], gcTime: 0 });
