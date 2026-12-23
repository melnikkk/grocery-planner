import type { ChangedEvent } from '@grocery-planner/shared';

interface EventStream {
  write: (chunk: string) => boolean;
  end: () => void;
  destroy: () => void;
  readonly writableLength: number;
}

interface StreamOwner {
  userId: string;
  householdId: string;
  sessionId: string;
}

export interface EventBus {
  connect: (
    owner: StreamOwner,
    stream: EventStream,
    onAccepted: () => void,
  ) => (() => void) | undefined;
  publish: (householdId: string, event: ChangedEvent) => void;
  closeUser: (userId: string) => void;
  closeSession: (sessionId: string) => void;
  closeAll: () => void;
  connectionCount: () => number;
}

export interface EventBusOptions {
  pingIntervalMs?: number;
  maxConnectionsPerUser?: number;
  maxBufferedBytes?: number;
}

interface Connection extends StreamOwner {
  stream: EventStream;
}

const pingFrame = 'event: ping\ndata: {}\n\n';

const addTo = <Key>(index: Map<Key, Set<Connection>>, key: Key, connection: Connection): void => {
  const set = index.get(key) ?? new Set<Connection>();
  set.add(connection);
  index.set(key, set);
};

const removeFrom = <Key>(
  index: Map<Key, Set<Connection>>,
  key: Key,
  connection: Connection,
): void => {
  const set = index.get(key);
  set?.delete(connection);
  if (set?.size === 0) {
    index.delete(key);
  }
};

export const createEventBus = ({
  pingIntervalMs = 15_000,
  maxConnectionsPerUser = 10,
  maxBufferedBytes = 16 * 1024,
}: EventBusOptions = {}): EventBus => {
  const byHousehold = new Map<string, Set<Connection>>();
  const byUser = new Map<string, Set<Connection>>();
  const bySession = new Map<string, Set<Connection>>();
  let total = 0;
  let timer: NodeJS.Timeout | undefined;

  const remove = (connection: Connection): void => {
    if (!byUser.get(connection.userId)?.has(connection)) {
      return;
    }
    removeFrom(byHousehold, connection.householdId, connection);
    removeFrom(byUser, connection.userId, connection);
    removeFrom(bySession, connection.sessionId, connection);
    total -= 1;
    if (total === 0 && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };

  const drop = (connection: Connection): void => {
    remove(connection);
    try {
      connection.stream.destroy();
    } catch {
      // The connection is already gone.
    }
  };

  const send = (connection: Connection, frame: string): void => {
    try {
      connection.stream.write(frame);
      if (connection.stream.writableLength > maxBufferedBytes) {
        drop(connection);
      }
    } catch {
      drop(connection);
    }
  };

  const finish = (connection: Connection): void => {
    remove(connection);
    try {
      connection.stream.end();
    } catch {
      connection.stream.destroy();
    }
  };

  const closeAllIn = (connections: Set<Connection> | undefined): void => {
    for (const connection of connections ?? []) {
      finish(connection);
    }
  };

  const ping = (): void => {
    for (const connections of byUser.values()) {
      for (const connection of connections) {
        send(connection, pingFrame);
      }
    }
  };

  return {
    connect: (owner, stream, onAccepted) => {
      if ((byUser.get(owner.userId)?.size ?? 0) >= maxConnectionsPerUser) {
        return undefined;
      }
      const connection: Connection = { ...owner, stream };
      addTo(byHousehold, owner.householdId, connection);
      addTo(byUser, owner.userId, connection);
      addTo(bySession, owner.sessionId, connection);
      total += 1;
      if (timer === undefined) {
        timer = setInterval(ping, pingIntervalMs);
        timer.unref();
      }
      onAccepted();
      send(connection, pingFrame);
      return () => {
        remove(connection);
      };
    },
    publish: (householdId, event) => {
      const frame = `event: changed\ndata: ${JSON.stringify(event)}\n\n`;
      for (const connection of byHousehold.get(householdId) ?? []) {
        send(connection, frame);
      }
    },
    closeUser: (userId) => {
      closeAllIn(byUser.get(userId));
    },
    closeSession: (sessionId) => {
      closeAllIn(bySession.get(sessionId));
    },
    closeAll: () => {
      for (const connections of byUser.values()) {
        closeAllIn(connections);
      }
    },
    connectionCount: () => total,
  };
};
