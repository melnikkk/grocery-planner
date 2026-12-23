import { afterEach, describe, expect, inject, it } from 'vitest';
import { runMigrations } from '../../src/db/migrate';
import { createTestApp } from '../support/test-app';

const open: Array<() => Promise<void>> = [];

const setup = (queryTimeoutMs?: number) => {
  const testApp = createTestApp({ databaseUrl: inject('testDatabaseUrl'), queryTimeoutMs });
  open.push(testApp.close);
  return testApp;
};

afterEach(async () => {
  await Promise.all(open.splice(0).map((close) => close()));
});

describe('database', () => {
  it('connects to the separate test database', async () => {
    const { database } = setup();
    const result = await database.$client.query<{ name: string }>(
      'select current_database() as name',
    );
    expect(result.rows[0]?.name).toBe('grocery_planner_test');
  });

  it('cancels a query that exceeds the timeout', async () => {
    const { database } = setup(300);
    const startedAt = performance.now();
    await expect(database.$client.query('select pg_sleep(10)')).rejects.toThrow();
    expect(performance.now() - startedAt).toBeLessThan(2_000);
  });

  it('runs migrations when there are none', async () => {
    const { database } = setup();
    await expect(runMigrations(database)).resolves.toBeUndefined();
  });
});
