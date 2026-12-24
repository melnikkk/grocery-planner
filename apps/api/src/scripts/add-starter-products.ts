import { parseArgs } from 'node:util';
import { memberEmailSchema } from '@grocery-planner/shared';
import { createDatabase } from '../db/client';
import { addStarterProducts } from '../features/households/service';
import { loadDatabaseUrl } from '../platform/config';
import { DomainError } from '../platform/domain-error';
import { configOrExit, exitWith } from '../platform/exit';
import { createLogger } from '../platform/logger';

const usage = 'Usage: household:add-starter-products --email "<email of any member>"';

const { values } = (() => {
  try {
    return parseArgs({ options: { email: { type: 'string' } }, strict: true });
  } catch {
    return exitWith(usage);
  }
})();

const email = memberEmailSchema.safeParse(values.email);
if (!email.success) {
  exitWith(usage);
}

const database = createDatabase({
  url: configOrExit(loadDatabaseUrl),
  logger: createLogger({ level: 'silent' }),
});
try {
  const added = await addStarterProducts(database, email.data);
  console.log(`Starter products added: ${added}`);
} catch (error) {
  exitWith(
    error instanceof DomainError
      ? error.message
      : 'Could not add the products. Check that the database is reachable and migrated.',
  );
} finally {
  await database.$client.end();
}
