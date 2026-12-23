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
  connect: (owner: StreamOwner, stream: EventStream) => (() => void) | undefined;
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

export const pingFrame = 'event: ping\ndata: {}\n\n';

export const createEventBus = ({
  pingIntervalMs = 15_000,
  maxConnectionsPerUser = 10,
  maxBufferedBytes = 16 * 1024,
}: EventBusOptions = {}): EventBus => {
  const connections = new Set<Connection>();
  let timer: NodeJS.Timeout | undefined;

  const userConnections = (userId: string): Array<Connection> =>
    [...connections].filter((connection) => connection.userId === userId);

  const remove = (connection: Connection): void => {
    connections.delete(connection);
    if (connections.size === 0) {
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

  const ping = (): void => {
    for (const connection of connections) {
      send(connection, pingFrame);
    }
  };

  return {
    connect: (owner, stream) => {
      if (userConnections(owner.userId).length >= maxConnectionsPerUser) {
        return undefined;
      }
      const connection: Connection = { ...owner, stream };
      connections.add(connection);
      timer ??= setInterval(ping, pingIntervalMs).unref();
      return () => {
        remove(connection);
      };
    },
    publish: (householdId, event) => {
      const frame = `event: changed\ndata: ${JSON.stringify(event)}\n\n`;
      for (const connection of connections) {
        if (connection.householdId === householdId) {
          send(connection, frame);
        }
      }
    },
    closeUser: (userId) => {
      userConnections(userId).forEach(finish);
    },
    closeSession: (sessionId) => {
      [...connections].filter((connection) => connection.sessionId === sessionId).forEach(finish);
    },
    closeAll: () => {
      [...connections].forEach(finish);
    },
    connectionCount: () => connections.size,
  };
};
