import {
  coveredForMenu,
  noAmounts,
  suggestedQuantity,
  type Need,
  type Quantity,
} from '@grocery-planner/shared';
import { and, eq } from 'drizzle-orm';
import type { AfterCommit } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import { inSequence } from '../../platform/in-sequence';
import { announceLists } from './announce-lists';
import {
  coveredColumns,
  coveredOfRow,
  customColumns,
  extraColumns,
  extraOfRow,
  needColumns,
  type LineRow,
} from './line-amounts';
import { ownLine } from './lines';

// A one-off item holds one quantity, so an extra in several units needs one item for each.
const quantitiesOf = (extra: Need): Array<Quantity | null> => {
  const quantities = (['g', 'ml', 'pcs'] as const)
    .map((unit) => suggestedQuantity({ ...noAmounts, [unit]: extra[unit] }))
    .filter((quantity) => quantity !== null);
  return quantities.length === 0 ? [null] : quantities;
};

const oneOffOf = (line: LineRow, quantity: Quantity | null) => ({
  householdId: line.householdId,
  menuId: line.menuId,
  name: line.name,
  group: line.group,
  storeId: line.storeId,
  movedGroup: line.movedGroup,
  movedStoreId: line.movedStoreId,
  // A one-off item cannot be at home.
  status: line.status === 'open' ? line.status : ('taken' as const),
  ...customColumns(quantity),
});

const nothingFromAProduct = {
  productId: null,
  brandNote: null,
  packAmount: null,
  packUnit: null,
  ...needColumns(noAmounts),
  ...coveredColumns(noAmounts),
  ...extraColumns(null),
  isNeeded: true,
};

// A menu part, which a deleted recipe can still ask for, stays a product line beside the items.
const planLine = (line: LineRow, extra: Need) => {
  const items = quantitiesOf(extra).map((quantity) => oneOffOf(line, quantity));
  if (line.isNeeded) {
    const covered = coveredForMenu({ covered: coveredOfRow(line), extra });
    return { changed: { ...extraColumns(null), ...coveredColumns(covered) }, added: items };
  }
  const [first, ...added] = items;
  return { changed: { ...nothingFromAProduct, ...first }, added };
};

const keepExtra = async (transaction: Transaction, line: LineRow): Promise<void> => {
  const extra = extraOfRow(line);
  if (extra === null) {
    return;
  }
  const { changed, added } = planLine(line, extra);
  await transaction.update(listItems).set(changed).where(ownLine(line.householdId, line.id));
  if (added.length > 0) {
    await transaction.insert(listItems).values(added);
  }
};

// Applies to every list, ended ones included.
export const keepExtrasAsOneOffs = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  productId: string,
): Promise<void> => {
  const lines = await transaction
    .select()
    .from(listItems)
    .where(
      and(
        eq(listItems.productId, productId),
        eq(listItems.householdId, householdId),
        eq(listItems.isExtra, true),
      ),
    );
  await inSequence(lines, (line) => keepExtra(transaction, line));
  announceLists(afterCommit, [...new Set(lines.map(({ menuId }) => menuId))]);
};
