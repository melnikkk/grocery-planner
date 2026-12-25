import { MutationCache, notifyManager, QueryCache, QueryClient } from '@tanstack/react-query';
import { losesAccess } from '@/auth/session-queries';
import { isSessionQuery, sessionQueryKey } from '@/shared/api/query-keys';

// The default scheduler waits for a later task, so a ticked checkbox would first show unticked.
notifyManager.setScheduler(queueMicrotask);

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
