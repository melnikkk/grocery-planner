import { and, count, eq } from 'drizzle-orm';
import type { ListedStore, Store, StoreInput } from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { currentProductsOf } from '../../db/not-deleted';
import { products, stores } from '../../db/schema';
import { isUniqueViolation } from '../../db/unique-violation';
import { DomainError, notFound } from '../../platform/domain-error';
import { announceListsWithStore, moveStoreLinesToAny } from '../list/service';

const storeColumns = { id: stores.id, name: stores.name };

const ownStore = (householdId: string, storeId: string) =>
  and(eq(stores.id, storeId), eq(stores.householdId, householdId));

const refuseTakenName = (error: unknown): never => {
  throw isUniqueViolation(error, 'stores_household_name_unique')
    ? new DomainError('conflict', 'STORE_NAME_TAKEN', 'Another store already has this name')
    : error;
};

export const listStores = (database: Database, householdId: string): Promise<Array<ListedStore>> =>
  database
    .select({ ...storeColumns, productCount: count(products.id) })
    .from(stores)
    .leftJoin(products, and(eq(products.storeId, stores.id), currentProductsOf(householdId)))
    .where(eq(stores.householdId, householdId))
    .groupBy(stores.id)
    .orderBy(alphabetical(stores.name));

export const addStore = (
  dependencies: ChangeDependencies,
  householdId: string,
  input: StoreInput,
): Promise<Store> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [store] = await transaction
      .insert(stores)
      .values({ householdId, name: input.name })
      .returning(storeColumns)
      .catch(refuseTakenName);
    if (store === undefined) {
      throw new Error('Store insert returned no row');
    }
    afterCommit.publish({ topic: 'stores' });
    return store;
  });

export const updateStore = (
  dependencies: ChangeDependencies,
  householdId: string,
  storeId: string,
  input: StoreInput,
): Promise<Store> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [store] = await transaction
      .update(stores)
      .set({ name: input.name })
      .where(ownStore(householdId, storeId))
      .returning(storeColumns)
      .catch(refuseTakenName);
    if (store === undefined) {
      throw notFound();
    }
    await announceListsWithStore(transaction, afterCommit, householdId, store.id);
    afterCommit.publish({ topic: 'stores' });
    return store;
  });

export const deleteStore = (
  dependencies: ChangeDependencies,
  householdId: string,
  storeId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    // The lines must let go of the store first, or the database refuses to delete it.
    await moveStoreLinesToAny(transaction, afterCommit, householdId, storeId);
    const deleted = await transaction
      .delete(stores)
      .where(ownStore(householdId, storeId))
      .returning({ id: stores.id });
    if (deleted.length === 0) {
      throw notFound();
    }
    afterCommit.publish({ topic: 'stores' });
    afterCommit.publish({ topic: 'products' });
  });
