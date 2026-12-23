import { parseArgs } from 'node:util';
import { ConfigError, loadDatabaseUrl } from '../config';
import { createDatabase } from '../db/client';
import {
  createHousehold,
  createHouseholdInputSchema,
  EmailAlreadyUsedError,
} from '../features/households/service';
import { createLogger } from '../logger';

const usage =
  'Usage: household:create --name "<household name>" --email "<first member email>" --time-zone "<IANA time zone>"';

const fail = (message: string): never => {
  console.error(message);
  return process.exit(1);
};

const { values } = (() => {
  try {
    return parseArgs({
      options: {
        name: { type: 'string' },
        email: { type: 'string' },
        'time-zone': { type: 'string' },
      },
      strict: true,
    });
  } catch {
    return fail(usage);
  }
})();

const parsed = createHouseholdInputSchema.safeParse({
  name: values.name,
  email: values.email,
  timeZone: values['time-zone'],
});
if (!parsed.success) {
  const flags: Record<string, string> = {
    name: '--name',
    email: '--email',
    timeZone: '--time-zone',
  };
  const problems = parsed.error.issues.map(
    (issue) => `${flags[String(issue.path[0])] ?? 'input'}: ${issue.message}`,
  );
  fail(`${problems.join('\n')}\n${usage}`);
}

const databaseUrl = (() => {
  try {
    return loadDatabaseUrl(process.env);
  } catch (error) {
    return fail(error instanceof ConfigError ? error.message : 'Invalid configuration');
  }
})();

const database = createDatabase({ url: databaseUrl, logger: createLogger({ level: 'silent' }) });
try {
  if (parsed.success) {
    const { id } = await createHousehold(database, parsed.data);
    console.log(`Created household ${id}`);
  }
} catch (error) {
  fail(
    error instanceof EmailAlreadyUsedError
      ? error.message
      : 'Could not create the household. Check that the database is reachable and migrated.',
  );
} finally {
  await database.$client.end();
}
