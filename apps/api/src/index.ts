import { resolve } from 'node:path';
import { createApp } from './app';
import { loadConfig } from './platform/config';
import { createDatabase } from './db/client';
import { createEventBus } from './platform/event-bus';
import { configOrExit } from './platform/exit';
import { createLogger } from './platform/logger';
import { startServer } from './platform/http/server';

const shutdownTimeoutMs = 10_000;

const config = configOrExit(loadConfig);
const logger = createLogger();
const events = createEventBus();
const database = createDatabase({ url: config.DATABASE_URL, logger });
const webRoot =
  config.WEB_DIST_DIR ??
  (config.NODE_ENV === 'production' ? resolve(import.meta.dirname, '../../web/dist') : undefined);
const host = config.AUTH_MODE === 'test' ? '127.0.0.1' : undefined;
const server = await startServer(
  createApp({ config, database, logger, events, webRoot }),
  config.PORT,
  host,
  events.closeAll,
);
logger.info({ port: server.port, authMode: config.AUTH_MODE }, 'listening');

let shuttingDown = false;

const shutdown = async (signal: string): Promise<void> => {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  const { forced } = await server.shutdown(shutdownTimeoutMs);
  if (forced) {
    logger.warn('shutdown timed out, open connections were closed');
  }
  await database.$client.end();
  logger.info('shutdown complete');
  process.exit(forced ? 1 : 0);
};

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    shutdown(signal).catch((error: unknown) => {
      logger.error({ err: error }, 'shutdown failed');
      process.exit(1);
    });
  });
}
