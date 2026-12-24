import { loadDatabaseUrl } from '../platform/config';
import { createDatabase } from '../db/client';
import { seedDevelopmentData } from '../db/seed';
import { configOrExit, exitWith } from '../platform/exit';
import { createLogger } from '../platform/logger';

const allowedEnvironments = new Set(['development', 'test']);

if (!allowedEnvironments.has(process.env.NODE_ENV ?? '')) {
  exitWith('Refusing to seed: NODE_ENV must be "development" or "test".');
}

const database = createDatabase({ url: configOrExit(loadDatabaseUrl), logger: createLogger() });
try {
  await seedDevelopmentData(database);
  console.log('Seeded example households');
} finally {
  await database.$client.end();
}
