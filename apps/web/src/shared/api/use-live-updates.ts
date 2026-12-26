import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { openLiveConnection } from './live-connection';
import { invalidationKeys, sessionQueryKey } from './query-keys';

// Requests already in flight are restarted: a change saved after such a request
// was answered, but before this connection opened, sent us no event. React Query
// would otherwise reuse an unfinished first load.
const restartActiveQueries = async (queryClient: QueryClient): Promise<void> => {
  const filters = { type: 'active' } as const;
  await queryClient.cancelQueries(filters);
  await queryClient.refetchQueries(filters);
};

export const useLiveUpdates = (): { connected: boolean } => {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const connection = openLiveConnection({
      onOpen: () => {
        setConnected(true);
        void restartActiveQueries(queryClient);
      },
      onChange: (change) => {
        for (const queryKey of invalidationKeys(change)) {
          void queryClient.invalidateQueries({ queryKey });
        }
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
