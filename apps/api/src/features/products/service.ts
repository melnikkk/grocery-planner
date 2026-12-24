import { and, eq, inArray } from 'drizzle-orm';
import type { BulkProductChange, Product, ProductInput } from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import {
  changeHousehold,
  type AfterCommit,
  type ChangeDependencies,
} from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { products, stores } from '../../db/schema';
import { isUniqueViolation } from '../../db/unique-violation';
import { DomainError, notFound } from '../../platform/domain-error';

type ProductRow = typeof products.$inferSelect;

const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  name: row.name,
  unit: row.unit,
  storeId: row.storeId,
  buyFresh: row.buyFresh,
  pack:
    row.packAmount === null || row.packUnit === null
      ? null
      : { amount: row.packAmount, unit: row.packUnit },
  brandNote: row.brandNote,
});

const toColumns = ({ pack, ...columns }: ProductInput) => ({
  ...columns,
  packAmount: pack?.amount ?? null,
  packUnit: pack?.unit ?? null,
});

const ownProduct = (householdId: string, productId: string) =>
  and(eq(products.id, productId), eq(products.householdId, householdId));

const refuseTakenName = (error: unknown): never => {
  throw isUniqueViolation(error, 'products_household_name_unique')
    ? new DomainError('conflict', 'PRODUCT_NAME_TAKEN', 'Another product already has this name')
    : error;
};

const assertOwnStore = async (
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

// Stores include how many products use them, so they change together.
const publishProductChange = (afterCommit: AfterCommit): void => {
  afterCommit.publish({ topic: 'products' });
  afterCommit.publish({ topic: 'stores' });
};

export const listProducts = async (
  database: Database,
  householdId: string,
): Promise<Array<Product>> => {
  const rows = await database
    .select()
    .from(products)
    .where(eq(products.householdId, householdId))
    .orderBy(alphabetical(products.name));
  return rows.map(toProduct);
};

export const addProduct = (
  dependencies: ChangeDependencies,
  householdId: string,
  input: ProductInput,
): Promise<Product> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnStore(transaction, householdId, input.storeId);
    const [row] = await transaction
      .insert(products)
      .values({ householdId, ...toColumns(input) })
      .returning()
      .catch(refuseTakenName);
    if (row === undefined) {
      throw new Error('Product insert returned no row');
    }
    publishProductChange(afterCommit);
    return toProduct(row);
  });

export const updateProduct = (
  dependencies: ChangeDependencies,
  householdId: string,
  productId: string,
  input: ProductInput,
): Promise<Product> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnStore(transaction, householdId, input.storeId);
    const [row] = await transaction
      .update(products)
      .set(toColumns(input))
      .where(ownProduct(householdId, productId))
      .returning()
      .catch(refuseTakenName);
    if (row === undefined) {
      throw notFound();
    }
    publishProductChange(afterCommit);
    return toProduct(row);
  });

export const changeProducts = (
  dependencies: ChangeDependencies,
  householdId: string,
  { productIds, storeId, buyFresh }: BulkProductChange,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnStore(transaction, householdId, storeId ?? null);
    const changed = await transaction
      .update(products)
      .set({ storeId, buyFresh })
      .where(and(inArray(products.id, productIds), eq(products.householdId, householdId)))
      .returning({ id: products.id });
    if (changed.length !== new Set(productIds).size) {
      throw notFound();
    }
    publishProductChange(afterCommit);
  });

export const deleteProduct = (
  dependencies: ChangeDependencies,
  householdId: string,
  productId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const deleted = await transaction
      .delete(products)
      .where(ownProduct(householdId, productId))
      .returning({ id: products.id });
    if (deleted.length === 0) {
      throw notFound();
    }
    publishProductChange(afterCommit);
  });
