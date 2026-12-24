import { changedEventSchema, type ChangedEvent } from '@grocery-planner/shared';

const eventsUrl = '/api/events';
const silenceLimitMs = 35_000;
const connectLimitMs = 10_000;
const firstRetryDelayMs = 500;
const longestRetryDelayMs = 10_000;

export const retryDelayMs = (attempt: number, random: () => number = Math.random): number => {
  const ceiling = Math.min(longestRetryDelayMs, firstRetryDelayMs * 2 ** attempt);
  return Math.round(ceiling * (0.5 + random() / 2));
};

const parseChange = (data: unknown): ChangedEvent | undefined => {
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

interface LiveConnectionHandlers {
  onOpen: () => void;
  onChange: (change: ChangedEvent) => void;
  onLost: () => void;
}

interface LiveConnection {
  reconnectNow: () => void;
  close: () => void;
}

export const openLiveConnection = ({
  onOpen,
  onChange,
  onLost,
}: LiveConnectionHandlers): LiveConnection => {
  let source: EventSource | undefined;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let failedAttempts = 0;

  const close = (): void => {
    clearTimeout(silenceTimer);
    clearTimeout(retryTimer);
    source?.close();
    source = undefined;
  };

  const retryLater = (): void => {
    close();
    retryTimer = setTimeout(connect, retryDelayMs(failedAttempts));
    failedAttempts += 1;
    onLost();
  };

  const expectSignWithin = (limitMs: number): void => {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(retryLater, limitMs);
  };

  function connect(): void {
    close();
    const next = new EventSource(eventsUrl);
    source = next;
    expectSignWithin(connectLimitMs);

    const listen = (type: string, handle: (event: Event) => void): void => {
      next.addEventListener(type, (event) => {
        if (source === next) {
          handle(event);
        }
      });
    };
    listen('open', () => {
      failedAttempts = 0;
      expectSignWithin(silenceLimitMs);
      onOpen();
    });
    listen('ping', () => {
      expectSignWithin(silenceLimitMs);
    });
    listen('changed', (event) => {
      expectSignWithin(silenceLimitMs);
      const change = parseChange(event instanceof MessageEvent ? event.data : undefined);
      if (change !== undefined) {
        onChange(change);
      }
    });
    listen('error', retryLater);
  }

  connect();
  return {
    reconnectNow: () => {
      failedAttempts = 0;
      connect();
    },
    close,
  };
};
