import { useQueryClient, type QueryFilters } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { changedEventSchema } from '@grocery-planner/shared';
import { sessionQueryKey } from '../auth/session-queries';
import { invalidationKey } from './query-keys';

const eventsUrl = '/api/events';
const silenceLimitMs = 35_000;
const connectLimitMs = 10_000;
const firstRetryDelayMs = 500;
const longestRetryDelayMs = 10_000;

export const retryDelayMs = (attempt: number, random: () => number = Math.random): number => {
  const ceiling = Math.min(longestRetryDelayMs, firstRetryDelayMs * 2 ** attempt);
  return Math.round(ceiling * (0.5 + random() / 2));
};

const parseChange = (data: unknown) => {
  if (typeof data !== 'string') {
    return undefined;
  }
  try {
    const parsed = changedEventSchema.safeParse(JSON.parse(data));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

export const useLiveUpdates = (): { connected: boolean } => {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let source: EventSource | undefined;
    let silenceTimer: ReturnType<typeof setTimeout> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let failedAttempts = 0;
    let hasConnectedBefore = false;

    const closeSource = (): void => {
      clearTimeout(silenceTimer);
      source?.close();
      source = undefined;
    };

    // Requests already in flight are restarted: a change saved after such a request
    // was answered, but before this connection opened, sent us no event. React Query
    // would otherwise reuse an unfinished first load.
    const refetchAfterConnect = (): void => {
      const skipSession = !hasConnectedBefore;
      const filters: QueryFilters = {
        type: 'active',
        predicate: (query) => !(skipSession && query.queryKey[0] === sessionQueryKey[0]),
      };
      void queryClient.cancelQueries(filters).then(() => queryClient.refetchQueries(filters));
      hasConnectedBefore = true;
    };

    const open = (): void => {
      clearTimeout(retryTimer);
      closeSource();
      const next = new EventSource(eventsUrl);
      source = next;
      const isCurrent = (): boolean => source === next;

      const watchSilence = (limitMs = silenceLimitMs): void => {
        clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          if (isCurrent()) {
            retryLater();
          }
        }, limitMs);
      };
      watchSilence(connectLimitMs);

      next.addEventListener('open', () => {
        if (!isCurrent()) {
          return;
        }
        failedAttempts = 0;
        setConnected(true);
        watchSilence();
        refetchAfterConnect();
      });
      next.addEventListener('ping', () => {
        if (isCurrent()) {
          watchSilence();
        }
      });
      next.addEventListener('changed', (message) => {
        if (!isCurrent()) {
          return;
        }
        watchSilence();
        const change = parseChange(message instanceof MessageEvent ? message.data : undefined);
        if (change !== undefined) {
          void queryClient.invalidateQueries({ queryKey: invalidationKey(change) });
        }
      });
      next.addEventListener('error', () => {
        if (isCurrent()) {
          retryLater();
        }
      });
    };

    const retryLater = (): void => {
      closeSource();
      setConnected(false);
      void queryClient.refetchQueries({ queryKey: sessionQueryKey });
      clearTimeout(retryTimer);
      retryTimer = setTimeout(open, retryDelayMs(failedAttempts));
      failedAttempts += 1;
    };

    const reconnectNow = (): void => {
      failedAttempts = 0;
      setConnected(false);
      open();
    };

    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        reconnectNow();
      }
    };

    open();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', reconnectNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', reconnectNow);
      clearTimeout(retryTimer);
      closeSource();
    };
  }, [queryClient]);

  return { connected };
};
