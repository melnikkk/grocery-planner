import { loadDatabaseUrl } from '../platform/config';
import { createDatabase } from '../db/client';
import { runMigrations } from '../db/migrate';
import { configOrExit } from '../platform/exit';
import { createLogger } from '../platform/logger';

const logger = createLogger();
const database = createDatabase({ url: configOrExit(loadDatabaseUrl), logger });

try {
  await runMigrations(database);
  logger.info('migrations applied');
} finally {
  await database.$client.end();
}
