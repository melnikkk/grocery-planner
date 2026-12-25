import { and, eq } from 'drizzle-orm';
import { DomainError } from '../platform/domain-error';
import type { Transaction } from './client';
import { stores } from './schema';

export const assertOwnStore = async (
  transaction: Transaction,
  householdId: string,
  storeId: string | null,
): Promise<void> => {
  if (storeId === null) {
    return;
  }
  const [store] = await transaction
    .select({ id: stores.id })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.householdId, householdId)));
  if (store === undefined) {
    throw new DomainError('conflict', 'STORE_NOT_FOUND', 'This store does not exist');
  }
};
