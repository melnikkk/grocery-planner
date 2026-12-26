import type { ListLine } from '@grocery-planner/shared';
import { and, eq, sql } from 'drizzle-orm';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { currentProductsOf } from '../../db/not-deleted';
import { products } from '../../db/schema';
import { linkItemToProduct } from '../list/item-linking';
import type { LineRow } from '../list/line-amounts';
import { findLine } from '../list/lines';
import { findOwnOneOff } from '../list/one-off-items';
import { publishProductChange } from './service';

// An existing product of that name is left as it is.
const findOrAddProduct = async (transaction: Transaction, item: LineRow) => {
  const [added] = await transaction
    .insert(products)
    .values({
      householdId: item.householdId,
      name: item.name,
      unit: item.customUnit ?? 'pcs',
      storeId: item.storeId,
    })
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
        currentProductsOf(item.householdId),
        eq(sql`lower(${products.name})`, sql`lower(${item.name})`),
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
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const item = await findOwnOneOff(transaction, householdId, lineId);
    const { product, isNew } = await findOrAddProduct(transaction, item);
    const linkedId = await linkItemToProduct(transaction, item, product);
    afterCommit.publish({ topic: 'list', menuId: item.menuId });
    if (isNew) {
      publishProductChange(afterCommit);
    }
    return findLine(transaction, householdId, linkedId);
  });
