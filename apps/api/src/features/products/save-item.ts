import type { ItemSave, ListLine, OneOffInput } from '@grocery-planner/shared';
import { and, eq, sql } from 'drizzle-orm';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { currentProductsOf } from '../../db/not-deleted';
import { products } from '../../db/schema';
import { linkItemToProduct } from '../list/item-linking';
import { assertOwnMenu, findLine } from '../list/lines';
import { storeIdOf } from '../list/moves';
import { findOwnOneOff } from '../list/one-off-items';
import { saveAddedExtra } from '../list/product-extras';
import { publishProductChange } from './service';

type WantedProduct = Pick<typeof products.$inferInsert, 'name' | 'unit' | 'storeId'>;

// An existing product of that name is left as it is.
const findOrAddProduct = async (
  transaction: Transaction,
  householdId: string,
  wanted: WantedProduct,
) => {
  const [added] = await transaction
    .insert(products)
    .values({ householdId, ...wanted })
    .onConflictDoNothing()
    .returning();
  if (added !== undefined) {
    return { product: added, isNew: true };
  }
  const [existing] = await transaction
    .select()
    .from(products)
    .where(
      and(
        currentProductsOf(householdId),
        eq(sql`lower(${products.name})`, sql`lower(${wanted.name})`),
      ),
    );
  if (existing === undefined) {
    throw new Error('A product with a taken name was not found');
  }
  return { product: existing, isNew: false };
};

export const saveItemAsProduct = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
  { buyOften }: ItemSave,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const item = await findOwnOneOff(transaction, householdId, lineId);
    const { product, isNew } = await findOrAddProduct(transaction, householdId, {
      name: item.name,
      unit: item.customUnit ?? 'pcs',
      storeId: item.storeId,
    });
    // Saving without the mark does not take it from a product that has it.
    if (buyOften) {
      await transaction.update(products).set({ buyOften }).where(eq(products.id, product.id));
    }
    const linkedId = await linkItemToProduct(transaction, item, product);
    afterCommit.publish({ topic: 'list', menuId: item.menuId });
    if (isNew || buyOften) {
      publishProductChange(afterCommit);
    }
    return findLine(transaction, householdId, linkedId);
  });

export const addAndSaveProduct = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  { name, quantity, group }: OneOffInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnMenu(transaction, householdId, menuId);
    const storeId = storeIdOf(group);
    await assertOwnStore(transaction, householdId, storeId);
    const { product, isNew } = await findOrAddProduct(transaction, householdId, {
      name,
      unit: quantity?.unit ?? 'pcs',
      storeId,
    });
    const extra = { quantity, group };
    const lineId = await saveAddedExtra(transaction, householdId, menuId, product, extra);
    afterCommit.publish({ topic: 'list', menuId });
    if (isNew) {
      publishProductChange(afterCommit);
    }
    return findLine(transaction, householdId, lineId);
  });
