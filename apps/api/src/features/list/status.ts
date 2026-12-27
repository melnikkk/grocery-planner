import { and, eq } from 'drizzle-orm';
import { coveredBy, noAmounts, reopenedNeed, type LineStatus } from '@grocery-planner/shared';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import {
  coveredColumns,
  extraColumns,
  needColumns,
  packOf,
  partsOfRow,
  type LineRow,
} from './line-amounts';
import { isProductLine } from './line-guards';
import { productLinesOf, updateLine } from './lines';
import { saveRecalculatedLists } from './recalculation';

type ProductRow = LineRow & { productId: string };

const coverLine = async (
  transaction: Transaction,
  row: ProductRow,
  status: Exclude<LineStatus, 'open'>,
): Promise<void> => {
  const covered = coveredBy(status, { ...partsOfRow(row), pack: packOf(row) });
  await updateLine(transaction, row, { status, ...coveredColumns(covered) });
  if (row.status !== 'open') {
    await saveRecalculatedLists(transaction, row.householdId, [row.menuId]);
  }
};

// A product has one open line at most, so the other one is merged into the reopened line.
const takeOverOpenLine = async (transaction: Transaction, row: ProductRow) => {
  const [open] = await transaction
    .delete(listItems)
    .where(
      and(productLinesOf(row.householdId, row.menuId, row.productId), eq(listItems.status, 'open')),
    )
    .returning();
  const { need, isNeeded, extra } = reopenedNeed(
    partsOfRow(row),
    open === undefined ? undefined : partsOfRow(open),
  );
  return { ...needColumns(need), isNeeded, ...extraColumns(extra) };
};

const reopenLine = async (transaction: Transaction, row: ProductRow): Promise<void> => {
  const combined = await takeOverOpenLine(transaction, row);
  await updateLine(transaction, row, {
    status: 'open',
    ...coveredColumns(noAmounts),
    ...combined,
  });
  await saveRecalculatedLists(transaction, row.householdId, [row.menuId]);
};

export const changeStatus = (
  transaction: Transaction,
  row: LineRow,
  status: LineStatus,
): Promise<void> => {
  // A one-off item is not calculated, so it covers nothing.
  if (!isProductLine(row)) {
    return updateLine(transaction, row, { status });
  }
  return status === 'open' ? reopenLine(transaction, row) : coverLine(transaction, row, status);
};
