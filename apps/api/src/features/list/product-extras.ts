import {
  noAmounts,
  quantityNeed,
  withAddedExtra,
  type GroupTarget,
  type LineChange,
  type ListLine,
  type Need,
  type ProductExtraInput,
} from '@grocery-planner/shared';
import { and, eq } from 'drizzle-orm';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { currentProductsOf } from '../../db/not-deleted';
import { listItems, products } from '../../db/schema';
import { DomainError } from '../../platform/domain-error';
import { inSequence } from '../../platform/in-sequence';
import { extraColumns, needColumns, partsOfRow, type LineRow } from './line-amounts';
import { assertOpen, assertProductLine } from './line-guards';
import { assertOwnMenu, findLine, ownLine, selectProductRows, updateLine } from './lines';
import { storeIdOf } from './moves';
import { detailsOf, usualPlacementOf, type ListedProduct } from './product-details';
import { saveRecalculatedLists } from './recalculation';

const findCurrentProduct = async (
  transaction: Transaction,
  householdId: string,
  productId: string,
): Promise<ListedProduct> => {
  const [product] = await transaction
    .select()
    .from(products)
    .where(and(eq(products.id, productId), currentProductsOf(householdId)));
  if (product === undefined) {
    throw new DomainError('not-found', 'PRODUCT_NOT_FOUND', 'This product does not exist');
  }
  return product;
};

const insertExtraLine = async (
  transaction: Transaction,
  householdId: string,
  menuId: string,
  product: ListedProduct,
  chosen: GroupTarget,
  extra: Need,
): Promise<string> => {
  const [line] = await transaction
    .insert(listItems)
    .values({
      householdId,
      menuId,
      productId: product.id,
      ...detailsOf(product),
      ...(usualPlacementOf(product) ?? { group: chosen.kind, storeId: storeIdOf(chosen) }),
      ...needColumns(noAmounts),
      isNeeded: false,
      ...extraColumns(extra),
    })
    .returning({ id: listItems.id });
  if (line === undefined) {
    throw new Error('Product extra insert returned no row');
  }
  return line.id;
};

// Answers the line that got the extra, or the last of it.
export const saveAddedExtra = async (
  transaction: Transaction,
  householdId: string,
  menuId: string,
  product: ListedProduct,
  { quantity, group }: Pick<ProductExtraInput, 'quantity' | 'group'>,
): Promise<string> => {
  const rows = await selectProductRows(transaction, householdId, menuId, product.id);
  const { changed, added } = withAddedExtra(
    quantity,
    rows.map((row) => Object.assign(partsOfRow(row), { id: row.id })),
  );
  await inSequence(changed, ({ id, need, extra }) =>
    updateLine(transaction, { householdId, id }, { ...needColumns(need), ...extraColumns(extra) }),
  );
  if (added !== null) {
    return insertExtraLine(transaction, householdId, menuId, product, group, added);
  }
  const last = changed.at(-1);
  if (last === undefined) {
    throw new Error('No line got the extra');
  }
  return last.id;
};

export const addProductExtra = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  input: ProductExtraInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnMenu(transaction, householdId, menuId);
    const product = await findCurrentProduct(transaction, householdId, input.productId);
    await assertOwnStore(transaction, householdId, storeIdOf(input.group));
    const lineId = await saveAddedExtra(transaction, householdId, menuId, product, input);
    afterCommit.publish({ topic: 'list', menuId });
    return findLine(transaction, householdId, lineId);
  });

const assertHasOpenExtra = (row: LineRow): void => {
  assertProductLine(row);
  assertOpen(row);
  if (!row.isExtra) {
    throw new DomainError('conflict', 'NO_EXTRA', 'This line has no extra');
  }
};

export const changeExtra = async (
  transaction: Transaction,
  row: LineRow,
  change: Extract<LineChange, { extra: unknown }>['extra'],
): Promise<void> => {
  assertHasOpenExtra(row);
  if (change !== null) {
    await updateLine(transaction, row, extraColumns(quantityNeed(change.quantity)));
    return;
  }
  if (!row.isNeeded) {
    await transaction.delete(listItems).where(ownLine(row.householdId, row.id));
    return;
  }
  await updateLine(transaction, row, extraColumns(null));
  // Without its extra, the line may belong to another group.
  await saveRecalculatedLists(transaction, row.householdId, [row.menuId]);
};
