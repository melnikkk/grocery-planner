import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { losesAccess } from '@/auth/session-queries';
import { isSessionQuery, sessionQueryKey } from '@/shared/api/query-keys';

export const createQueryClient = (): QueryClient => {
  const refreshSessionWhenAccessIsLost = (error: unknown): void => {
    if (losesAccess(error)) {
      void client.invalidateQueries({ queryKey: sessionQueryKey });
    }
  };
  const client: QueryClient = new QueryClient({
    // Otherwise a change made offline waits silently instead of failing.
    defaultOptions: { mutations: { networkMode: 'always' } },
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
