import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { z } from 'zod';
import { demoUser } from '@grocery-planner/shared';
import { members, products } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { starterProducts } from '../../src/db/starter-products';
import { countRows, resetAuthTables } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const run = promisify(execFile);
const apiDirectory = fileURLToPath(new URL('../..', import.meta.url));
const databaseUrl = inject('testDatabaseUrl');
const { database, close } = createTestApp({ databaseUrl });

const failureSchema = z.object({ code: z.number(), stdout: z.string(), stderr: z.string() });

interface Outcome {
  code: number;
  output: string;
}

const script = async (
  name: string,
  args: ReadonlyArray<string>,
  env: Record<string, string>,
): Promise<Outcome> => {
  try {
    const { stdout, stderr } = await run(
      process.execPath,
      ['--import', 'tsx', `src/scripts/${name}.ts`, ...args],
      { cwd: apiDirectory, env: { PATH: process.env.PATH, DATABASE_URL: databaseUrl, ...env } },
    );
    return { code: 0, output: stdout + stderr };
  } catch (error) {
    const failure = failureSchema.parse(error);
    return { code: failure.code, output: `${failure.stdout}${failure.stderr}` };
  }
};

const createHousehold = (...args: Array<string>) => script('create-household', args, {});

const addStarterProducts = (...args: Array<string>) => script('add-starter-products', args, {});

beforeEach(() => resetAuthTables(database));
afterAll(close);

describe('household:create', () => {
  it('creates a household and a first member with the starter products', async () => {
    const result = await createHousehold(
      '--name',
      'Home',
      '--email',
      'First@Example.com',
      '--time-zone',
      'Europe/Berlin',
    );

    expect(result.code).toBe(0);
    expect(result.output).toMatch(/Created household [0-9a-f-]{36}/);
    expect(result.output).not.toContain('example.com');
    const { rows } = await database.$client.query<{ email: string }>('select email from members');
    expect(rows).toEqual([{ email: 'first@example.com' }]);
    expect((await countRows(database)).households).toBe(1);
    expect(await database.$count(products)).toBe(starterProducts.length);
  });

  it('says clearly that an email is already used, and changes nothing', async () => {
    const args = ['--name', 'Home', '--email', 'a@example.com', '--time-zone', 'UTC'];
    await createHousehold(...args);
    const before = await countRows(database);

    const again = await createHousehold(
      '--name',
      'Other',
      '--email',
      'A@EXAMPLE.com',
      '--time-zone',
      'UTC',
    );

    expect(again.code).toBe(1);
    expect(again.output).toContain('already belongs to a member');
    expect(await countRows(database)).toEqual(before);
  });

  it('rejects an unknown time zone and missing options', async () => {
    const badZone = await createHousehold(
      '--name',
      'Home',
      '--email',
      'a@example.com',
      '--time-zone',
      'Mars/Base',
    );
    expect(badZone.code).toBe(1);
    expect(badZone.output).toContain('--time-zone');
    const none = await createHousehold();
    expect(none.code).toBe(1);
    expect(none.output).toContain('Usage');
    expect((await countRows(database)).households).toBe(0);
  });

  it('needs only DATABASE_URL, not the sign-in settings', async () => {
    const result = await script(
      'create-household',
      ['--name', 'Home', '--email', 'a@example.com', '--time-zone', 'UTC'],
      { NODE_ENV: 'production' },
    );
    expect(result.code).toBe(0);
  });
});

describe('household:add-starter-products', () => {
  it('adds only the missing products, and only to the household of that member', async () => {
    await seedDevelopmentData(database);
    await database.delete(products);
    const [ana] = await database.select().from(members).where(eq(members.email, demoUser.email));
    const householdId = ana?.householdId ?? '';
    const existing = { householdId, name: 'POTATOES', unit: 'kg', buyFresh: true } as const;
    await database.insert(products).values(existing);

    const result = await addStarterProducts('--email', demoUser.email.toUpperCase());

    expect(result).toEqual({
      code: 0,
      output: `Starter products added: ${starterProducts.length - 1}\n`,
    });
    const rows = await database.select().from(products);
    expect(rows).toHaveLength(starterProducts.length);
    expect(rows.every((row) => row.householdId === householdId)).toBe(true);
    expect(rows.filter((row) => row.name.toLowerCase() === 'potatoes')).toMatchObject([existing]);

    const again = await addStarterProducts('--email', demoUser.email);
    expect(again.output).toBe('Starter products added: 0\n');
  });

  it('adds back a deleted product, which it keeps apart from the deleted one', async () => {
    await seedDevelopmentData(database);
    await database.update(products).set({ deletedAt: new Date() });

    const result = await addStarterProducts('--email', demoUser.email);

    expect(result.output).toBe(`Starter products added: ${starterProducts.length}\n`);
    // Both seeded households, and the new rows of this one.
    expect(await database.$count(products)).toBe(starterProducts.length * 3);
  });

  it('explains an unknown member and a missing email', async () => {
    const unknown = await addStarterProducts('--email', 'nobody@example.com');
    const none = await addStarterProducts();

    expect([unknown.code, none.code]).toEqual([1, 1]);
    expect(unknown.output).toContain('No household has a member with that email');
    expect(none.output).toContain('Usage');
  });
});

describe('configuration errors', () => {
  it.each([['migrate'], ['seed-dev']])('%s names a missing variable in one line', async (name) => {
    const result = await script(name, [], { NODE_ENV: 'test', DATABASE_URL: '' });
    expect(result.code).toBe(1);
    expect(result.output.trim()).toBe('Invalid environment variables: DATABASE_URL (invalid)');
  });
});

describe('db:seed', () => {
  it('seeds two households in development and again without changes', async () => {
    const first = await script('seed-dev', [], { NODE_ENV: 'development' });
    expect(first.code).toBe(0);
    const counts = await countRows(database);
    expect(counts.households).toBe(2);
    expect(counts.members).toBe(4);

    const second = await script('seed-dev', [], { NODE_ENV: 'test' });
    expect(second.code).toBe(0);
    expect(await countRows(database)).toEqual(counts);
  });

  it.each([['production'], ['']])('refuses to run with NODE_ENV=%j', async (nodeEnv) => {
    const result = await script('seed-dev', [], nodeEnv === '' ? {} : { NODE_ENV: nodeEnv });
    expect(result.code).toBe(1);
    expect(result.output).toContain('Refusing to seed');
    expect((await countRows(database)).households).toBe(0);
  });
});
