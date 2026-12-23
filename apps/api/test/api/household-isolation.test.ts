import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { demoUser, meResponseSchema } from '@grocery-planner/shared';
import { seedDevelopmentData, seedHouseholds } from '../../src/db/seed';
import { countRows, resetAuthTables, signInWithPassword } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const { app, database, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });

beforeAll(async () => {
  await resetAuthTables(database);
  await seedDevelopmentData(database);
});
afterAll(close);

describe('seeded users and their households', () => {
  it('gives every seeded user only their own household and its members', async () => {
    const seeded = seedHouseholds.flatMap((household) =>
      household.members.map((member) => ({ household, member })),
    );
    expect(seeded).toHaveLength(4);
    const householdIds = await Promise.all(
      seeded.map(async ({ household, member }) => {
        const { agent, response } = await signInWithPassword(app, member.email, demoUser.password);
        expect(response.status).toBe(200);
        const me = meResponseSchema.parse((await agent.get('/api/me')).body);

        expect(me.user.email).toBe(member.email);
        expect(me.household.name).toBe(household.name);
        expect(me.members.map((other) => other.email).toSorted()).toEqual(
          household.members.map((other) => other.email).toSorted(),
        );
        return me.household.id;
      }),
    );
    const households = new Set(householdIds);

    expect(households.size).toBe(2);
  });

  it('is safe to run twice', async () => {
    const before = await countRows(database);

    await seedDevelopmentData(database);

    expect(await countRows(database)).toEqual(before);
    const { response } = await signInWithPassword(app, demoUser.email, demoUser.password);
    expect(response.status).toBe(200);
  });

  it('rejects a wrong password and an unknown user the same way', async () => {
    const wrong = await signInWithPassword(app, demoUser.email, 'not-the-password');
    const unknown = await signInWithPassword(app, 'nobody@example.com', demoUser.password);
    expect([wrong.response.status, unknown.response.status]).toEqual([401, 401]);
    expect(wrong.response.body).toEqual(unknown.response.body);
  });
});
