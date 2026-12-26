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
import { assertOwnMenu, findLine, ownLine, selectProductRows } from './lines';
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
const saveAddedExtra = async (
  transaction: Transaction,
  householdId: string,
  menuId: string,
  product: ListedProduct,
  { quantity, group }: ProductExtraInput,
): Promise<string> => {
  const rows = await selectProductRows(transaction, householdId, menuId, product.id);
  const { changed, added } = withAddedExtra(
    quantity,
    rows.map((row) => Object.assign(partsOfRow(row), { id: row.id })),
  );
  await inSequence(changed, async ({ id, need, extra }) => {
    await transaction
      .update(listItems)
      .set({ ...needColumns(need), ...extraColumns(extra) })
      .where(ownLine(householdId, id));
  });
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

const assertHasOpenExtra = ({ productId, status, isExtra }: LineRow): void => {
  if (productId === null) {
    throw new DomainError('conflict', 'NOT_A_PRODUCT_LINE', 'This line is a one-off item');
  }
  if (status !== 'open') {
    throw new DomainError('conflict', 'LINE_NOT_OPEN', 'Untick or put back this line first');
  }
  if (!isExtra) {
    throw new DomainError('conflict', 'NO_EXTRA', 'This line has no extra');
  }
};

export const changeExtra = async (
  transaction: Transaction,
  row: LineRow,
  change: Extract<LineChange, { extra: unknown }>['extra'],
): Promise<void> => {
  assertHasOpenExtra(row);
  const line = ownLine(row.householdId, row.id);
  if (change !== null) {
    await transaction
      .update(listItems)
      .set(extraColumns(quantityNeed(change.quantity)))
      .where(line);
    return;
  }
  if (!row.isNeeded) {
    await transaction.delete(listItems).where(line);
    return;
  }
  await transaction.update(listItems).set(extraColumns(null)).where(line);
  // Without its extra, the line may belong to another group.
  await saveRecalculatedLists(transaction, row.householdId, [row.menuId]);
};
