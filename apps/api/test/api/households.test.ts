import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { EmailAlreadyUsedError } from '../../src/db/insert-member';
import { createHousehold, createHouseholdInputSchema } from '../../src/features/households/service';
import { countRows, resetAuthTables } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const { database, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });

beforeEach(() => resetAuthTables(database));
afterAll(close);

const parse = (overrides: Record<string, unknown> = {}) =>
  createHouseholdInputSchema.safeParse({
    name: ' Home ',
    email: ' First.Member@Example.COM ',
    timeZone: 'Europe/Berlin',
    ...overrides,
  });

const sqlError = async (statement: string, values: ReadonlyArray<unknown> = []) => {
  try {
    await database.$client.query(statement, [...values]);
  } catch (error) {
    return error instanceof Error && 'code' in error ? String(error.code) : 'unknown';
  }
  return 'none';
};

describe('createHousehold', () => {
  it('creates the household and its first member together, with a lower-case email', async () => {
    const input = parse();
    expect(input.success && input.data).toEqual({
      name: 'Home',
      email: 'first.member@example.com',
      timeZone: 'Europe/Berlin',
    });
    if (!input.success) {
      return;
    }

    const { id } = await createHousehold(database, input.data);

    const { rows } = await database.$client.query<{ name: string; email: string; user_id: null }>(
      'select h.name, m.email, m.user_id from households h join members m on m.household_id = h.id where h.id = $1',
      [id],
    );
    expect(rows).toEqual([{ name: 'Home', email: 'first.member@example.com', user_id: null }]);
  });

  it('leaves nothing behind when the email is already used, whatever its case', async () => {
    const first = parse();
    const second = parse({ name: 'Other', email: 'FIRST.member@example.com' });
    if (!first.success || !second.success) {
      throw new Error('Input should be valid');
    }
    await createHousehold(database, first.data);
    const before = await countRows(database);

    await expect(createHousehold(database, second.data)).rejects.toBeInstanceOf(
      EmailAlreadyUsedError,
    );

    expect(await countRows(database)).toEqual(before);
  });

  it.each(['Mars/Base', '+02:00', '', '../etc/passwd', 'Europe/', 'Not A Zone'])(
    'rejects the time zone %j',
    (timeZone) => {
      expect(parse({ timeZone }).success).toBe(false);
    },
  );

  it.each([
    ['UTC', 'UTC'],
    ['europe/berlin', 'Europe/Berlin'],
    ['America/Argentina/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
  ])('accepts the time zone %s and stores %s', (timeZone, stored) => {
    const result = parse({ timeZone });
    expect(result.success && result.data.timeZone).toBe(stored);
  });

  it.each([{ name: '   ' }, { name: 'x'.repeat(101) }, { email: 'not-an-email' }, { email: '' }])(
    'rejects invalid input %j',
    (overrides) => {
      expect(parse(overrides).success).toBe(false);
    },
  );
});

const household = async (): Promise<string> => {
  const { rows } = await database.$client.query<{ id: string }>(
    "insert into households (name, time_zone) values ('Home', 'UTC') returning id",
  );
  return rows[0]?.id ?? '';
};

describe('database rules', () => {
  it('refuses a member email that is not lower case', async () => {
    const id = await household();
    expect(
      await sqlError('insert into members (household_id, email) values ($1, $2)', [id, 'A@x.com']),
    ).toBe('23514');
  });

  it('refuses the same email in two households', async () => {
    const first = await household();
    const second = await household();
    const insert = 'insert into members (household_id, email) values ($1, $2)';
    expect(await sqlError(insert, [first, 'a@example.com'])).toBe('none');
    expect(await sqlError(insert, [second, 'a@example.com'])).toBe('23505');
  });

  it('refuses one user in two members', async () => {
    const id = await household();
    const { rows } = await database.$client.query<{ id: string }>(
      "insert into users (name, email) values ('A', 'a@example.com') returning id",
    );
    const insert = 'insert into members (household_id, email, user_id) values ($1, $2, $3)';
    expect(await sqlError(insert, [id, 'a@example.com', rows[0]?.id])).toBe('none');
    expect(await sqlError(insert, [id, 'b@example.com', rows[0]?.id])).toBe('23505');
  });

  it('uses UUID keys and time-zone-aware timestamps in all six tables', async () => {
    const { rows } = await database.$client.query<{
      table_name: string;
      column_name: string;
      data_type: string;
    }>(
      `select table_name, column_name, data_type from information_schema.columns
       where table_schema = 'public' and table_name in
         ('households','members','users','sessions','accounts','verifications')
         and (column_name = 'id' or column_name like '%\\_at')`,
    );
    const tables = new Set(rows.map((row) => row.table_name));
    expect(tables.size).toBe(6);
    for (const row of rows) {
      expect(row.data_type, `${row.table_name}.${row.column_name}`).toBe(
        row.column_name === 'id' ? 'uuid' : 'timestamp with time zone',
      );
    }
    for (const table of tables) {
      const columns = rows.filter((row) => row.table_name === table).map((row) => row.column_name);
      expect(columns).toEqual(expect.arrayContaining(['id', 'created_at', 'updated_at']));
    }
  });
});
