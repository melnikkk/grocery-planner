import { coveredBy, noAmounts, quantityNeed, withAddedExtra } from '@grocery-planner/shared';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import {
  coveredColumns,
  customColumns,
  customQuantityOf,
  extraColumns,
  needColumns,
  partsOfRow,
  type LineRow,
} from './line-amounts';
import { ownLine, selectProductRows } from './lines';
import { endReturnedMoves } from './moves';
import { detailsOf, usualPlacementOf, type ListedProduct } from './product-details';

// The normal group becomes the product's, and the item stays where it is by being moved there.
const placementColumns = (item: LineRow, product: ListedProduct) => {
  const usual = usualPlacementOf(product);
  if (usual === null) {
    return {};
  }
  return {
    ...usual,
    movedGroup: item.movedGroup ?? item.group,
    movedStoreId: item.movedGroup === null ? item.storeId : item.movedStoreId,
  };
};

// What was ticked showed no packs, so only the item's own quantity is covered.
const coveredByItem = (item: LineRow) =>
  item.status === 'open'
    ? noAmounts
    : coveredBy('taken', {
        need: noAmounts,
        covered: noAmounts,
        customQuantity: null,
        isNeeded: false,
        extra: quantityNeed(customQuantityOf(item)),
        pack: null,
      });

const turnIntoProductLine = async (
  transaction: Transaction,
  item: LineRow,
  product: ListedProduct,
): Promise<void> => {
  const line = ownLine(item.householdId, item.id);
  await transaction
    .update(listItems)
    .set({
      productId: product.id,
      ...detailsOf(product),
      ...placementColumns(item, product),
      ...customColumns(null),
      ...needColumns(noAmounts),
      isNeeded: false,
      ...extraColumns(quantityNeed(customQuantityOf(item))),
      ...coveredColumns(coveredByItem(item)),
    })
    .where(line);
  await endReturnedMoves(transaction, line);
};

const mergeIntoOpenLine = async (
  transaction: Transaction,
  item: LineRow,
  open: LineRow,
): Promise<void> => {
  const { changed } = withAddedExtra(customQuantityOf(item), [partsOfRow(open)]);
  const [merged] = changed;
  if (merged === undefined) {
    throw new Error('The open line did not take the item');
  }
  await transaction
    .update(listItems)
    .set(extraColumns(merged.extra))
    .where(ownLine(open.householdId, open.id));
  await transaction.delete(listItems).where(ownLine(item.householdId, item.id));
};

// Answers the line that now stands for the one-off item.
export const linkItemToProduct = async (
  transaction: Transaction,
  item: LineRow,
  product: ListedProduct,
): Promise<string> => {
  const rows = await selectProductRows(transaction, item.householdId, item.menuId, product.id);
  const open = rows.find(({ status }) => status === 'open');
  if (item.status !== 'open' || open === undefined) {
    await turnIntoProductLine(transaction, item, product);
    return item.id;
  }
  await mergeIntoOpenLine(transaction, item, open);
  return open.id;
};
