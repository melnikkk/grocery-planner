import { ConfigError, loadDatabaseUrl } from '../config';
import { createDatabase } from '../db/client';
import { seedDevelopmentData } from '../db/seed';
import { createLogger } from '../logger';

const allowedEnvironments = new Set(['development', 'test']);

if (!allowedEnvironments.has(process.env.NODE_ENV ?? '')) {
  console.error('Refusing to seed: NODE_ENV must be "development" or "test".');
  process.exit(1);
}

const databaseUrl = (() => {
  try {
    return loadDatabaseUrl(process.env);
  } catch (error) {
    console.error(error instanceof ConfigError ? error.message : 'Invalid configuration');
    return process.exit(1);
  }
})();

const database = createDatabase({ url: databaseUrl, logger: createLogger() });
try {
  await seedDevelopmentData(database);
  console.log('Seeded example households');
} finally {
  await database.$client.end();
}
