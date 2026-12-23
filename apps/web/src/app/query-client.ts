import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isSessionQuery, losesAccess, sessionQueryKey } from '../auth/session-queries';

export const createQueryClient = (): QueryClient => {
  const refreshSessionWhenAccessIsLost = (error: unknown): void => {
    if (losesAccess(error)) {
      void client.invalidateQueries({ queryKey: sessionQueryKey });
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (!isSessionQuery(query)) {
          refreshSessionWhenAccessIsLost(error);
        }
      },
    }),
    mutationCache: new MutationCache({ onError: refreshSessionWhenAccessIsLost }),
  });
  return client;
};
