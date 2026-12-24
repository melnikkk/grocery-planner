import { eq } from 'drizzle-orm';
import type { ChangedEvent } from '@grocery-planner/shared';
import { DomainError } from '../platform/domain-error';
import type { EventBus } from '../platform/event-bus';
import type { Database, Transaction } from './client';
import { households } from './schema';

export interface ChangeDependencies {
  database: Database;
  events: EventBus;
}

export interface AfterCommit {
  publish: (event: ChangedEvent) => void;
  closeUser: (userId: string) => void;
}

export const changeHousehold = async <Result>(
  { database, events }: ChangeDependencies,
  householdId: string,
  change: (transaction: Transaction, afterCommit: AfterCommit) => Promise<Result>,
): Promise<Result> => {
  const effects: Array<() => void> = [];
  const afterCommit: AfterCommit = {
    publish: (event) => {
      effects.push(() => {
        events.publish(householdId, event);
      });
    },
    closeUser: (userId) => {
      effects.push(() => {
        events.closeUser(userId);
      });
    },
  };
  const result = await database.transaction(async (transaction) => {
    const [household] = await transaction
      .select({ id: households.id })
      .from(households)
      .where(eq(households.id, householdId))
      .for('update');
    if (household === undefined) {
      throw new DomainError('not-found', 'NOT_FOUND', 'Not found');
    }
    return change(transaction, afterCommit);
  });
  for (const effect of effects) {
    effect();
  }
  return result;
};
