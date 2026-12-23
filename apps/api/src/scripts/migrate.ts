import { loadDatabaseUrl } from '../config';
import { createDatabase } from '../db/client';
import { runMigrations } from '../db/migrate';
import { createLogger } from '../logger';

const logger = createLogger();
const database = createDatabase({ url: loadDatabaseUrl(process.env), logger });

try {
  await runMigrations(database);
  logger.info('migrations applied');
} finally {
  await database.$client.end();
}
