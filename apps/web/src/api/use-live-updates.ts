import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { isSessionQuery, sessionQueryKey } from '../auth/session-queries';
import { openLiveConnection } from './live-connection';
import { invalidationKey } from './query-keys';

// Requests already in flight are restarted: a change saved after such a request
// was answered, but before this connection opened, sent us no event. React Query
// would otherwise reuse an unfinished first load.
const restartActiveQueries = async (
  queryClient: QueryClient,
  { includeSession }: { includeSession: boolean },
): Promise<void> => {
  const filters = {
    type: 'active',
    predicate: (query: { queryKey: ReadonlyArray<unknown> }) =>
      includeSession || !isSessionQuery(query),
  } as const;
  await queryClient.cancelQueries(filters);
  await queryClient.refetchQueries(filters);
};

export const useLiveUpdates = (): { connected: boolean } => {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let isFirstConnection = true;
    const connection = openLiveConnection({
      onOpen: () => {
        setConnected(true);
        void restartActiveQueries(queryClient, { includeSession: !isFirstConnection });
        isFirstConnection = false;
      },
      onChange: (change) => {
        void queryClient.invalidateQueries({ queryKey: invalidationKey(change) });
      },
      onLost: () => {
        setConnected(false);
        void queryClient.refetchQueries({ queryKey: sessionQueryKey });
      },
    });

    const reconnectNow = (): void => {
      setConnected(false);
      connection.reconnectNow();
    };
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        reconnectNow();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', reconnectNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', reconnectNow);
      connection.close();
    };
  }, [queryClient]);

  return { connected };
};
