import { parseArgs } from 'node:util';
import { loadDatabaseUrl } from '../platform/config';
import { createDatabase } from '../db/client';
import { configOrExit, exitWith } from '../platform/exit';
import { EmailAlreadyUsedError } from '../db/insert-member';
import { createHousehold, createHouseholdInputSchema } from '../features/households/service';
import { createLogger } from '../platform/logger';

const usage =
  'Usage: household:create --name "<household name>" --email "<first member email>" --time-zone "<IANA time zone>"';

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
    return exitWith(usage);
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
  exitWith(`${problems.join('\n')}\n${usage}`);
}

const database = createDatabase({
  url: configOrExit(loadDatabaseUrl),
  logger: createLogger({ level: 'silent' }),
});
try {
  const { id } = await createHousehold(database, parsed.data);
  console.log(`Created household ${id}`);
} catch (error) {
  exitWith(
    error instanceof EmailAlreadyUsedError
      ? error.message
      : 'Could not create the household. Check that the database is reachable and migrated.',
  );
} finally {
  await database.$client.end();
}
