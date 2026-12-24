import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { changeHousehold } from '../../src/db/change-household';
import { households } from '../../src/db/schema';
import { DomainError } from '../../src/platform/domain-error';
import type { EventBus } from '../../src/platform/event-bus';
import { resetAuthTables } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const { database, events, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });
const unknownId = '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f';

let householdId = '';
let announced: Array<string> = [];

const recordingEvents: EventBus = {
  ...events,
  publish: (household, event) => {
    announced.push(`${household === householdId ? 'own' : 'other'}:${event.topic}`);
  },
  closeUser: (userId) => {
    announced.push(`close:${userId}`);
  },
};
const dependencies = { database, events: recordingEvents };

const nameOf = async (id: string): Promise<string | undefined> => {
  const [row] = await database.select().from(households).where(eq(households.id, id));
  return row?.name;
};

beforeEach(async () => {
  await resetAuthTables(database);
  const [household] = await database
    .insert(households)
    .values({ name: 'Before', timeZone: 'UTC' })
    .returning({ id: households.id });
  householdId = household?.id ?? '';
  announced = [];
});
afterAll(close);

describe('changeHousehold', () => {
  it('announces changes in order, only after the commit', async () => {
    const result = await changeHousehold(
      dependencies,
      householdId,
      async (transaction, afterCommit) => {
        afterCommit.closeUser('ben');
        afterCommit.publish({ topic: 'household' });
        await transaction
          .update(households)
          .set({ name: 'After' })
          .where(eq(households.id, householdId));
        expect(announced).toEqual([]);
        return 'done';
      },
    );

    expect(result).toBe('done');
    expect(await nameOf(householdId)).toBe('After');
    expect(announced).toEqual(['close:ben', 'own:household']);
  });

  it('saves and announces nothing when the change fails', async () => {
    const change = changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
      await transaction.update(households).set({ name: 'After' });
      afterCommit.publish({ topic: 'household' });
      throw new DomainError('conflict', 'REFUSED', 'Refused');
    });

    await expect(change).rejects.toMatchObject({ code: 'REFUSED' });
    expect(await nameOf(householdId)).toBe('Before');
    expect(announced).toEqual([]);
  });

  it('runs changes to one household one at a time', async () => {
    const append = (suffix: string) =>
      changeHousehold(dependencies, householdId, async (transaction) => {
        const [row] = await transaction
          .select()
          .from(households)
          .where(eq(households.id, householdId));
        await transaction
          .update(households)
          .set({ name: `${row?.name}${suffix}` })
          .where(eq(households.id, householdId));
      });

    await Promise.all(['1', '2', '3', '4'].map(append));

    const suffixes = (await nameOf(householdId))?.replace('Before', '').split('');
    expect(suffixes?.toSorted()).toEqual(['1', '2', '3', '4']);
  });

  it('refuses a household that does not exist', async () => {
    const change = changeHousehold(dependencies, unknownId, () => Promise.resolve());

    await expect(change).rejects.toMatchObject({ kind: 'not-found' });
  });
});
