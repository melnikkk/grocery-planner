import { loadConfig } from '../config';
import { createDatabase } from '../db/client';
import { runMigrations } from '../db/migrate';
import { createLogger } from '../logger';

const config = loadConfig(process.env);
const logger = createLogger();
const database = createDatabase({ url: config.DATABASE_URL, logger });

try {
  await runMigrations(database);
  logger.info('migrations applied');
} finally {
  await database.$client.end();
}
