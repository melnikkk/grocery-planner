import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { losesAccess, sessionQueryKey } from '../auth/session-queries';

export const createQueryClient = (): QueryClient => {
  const refreshSessionWhenAccessIsLost = (error: unknown): void => {
    if (losesAccess(error)) {
      void client.invalidateQueries({ queryKey: sessionQueryKey });
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.queryKey[0] !== sessionQueryKey[0]) {
          refreshSessionWhenAccessIsLost(error);
        }
      },
    }),
    mutationCache: new MutationCache({ onError: refreshSessionWhenAccessIsLost }),
  });
  return client;
};
