import { and, eq } from 'drizzle-orm';
import {
  coveredBy,
  coveredForMenu,
  largerNeed,
  noAmounts,
  reopenedNeed,
  type LineStatus,
} from '@grocery-planner/shared';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import {
  coveredColumns,
  coveredOfRow,
  extraColumns,
  extraOfRow,
  needColumns,
  needOfRow,
  packOf,
  partsOfRow,
  type LineRow,
} from './line-amounts';
import { saveRecalculatedLists } from './recalculation';

const coverLine = async (
  transaction: Transaction,
  row: LineRow,
  status: Exclude<LineStatus, 'open'>,
): Promise<void> => {
  // A one-off item is not calculated, so it covers nothing. A line that switches between taken and
  // at home never covers less than before, because what was bought is still there.
  const covered =
    row.productId === null
      ? noAmounts
      : coveredBy(status, {
          ...partsOfRow(row),
          need: largerNeed(
            needOfRow(row),
            coveredForMenu({ covered: coveredOfRow(row), extra: extraOfRow(row) }),
          ),
          pack: packOf(row),
        });
  await transaction
    .update(listItems)
    .set({ status, ...coveredColumns(covered) })
    .where(and(eq(listItems.id, row.id), eq(listItems.householdId, row.householdId)));
  if (row.status !== 'open' && row.productId !== null) {
    await saveRecalculatedLists(transaction, row.householdId, [row.menuId]);
  }
};

// A product has one open line at most, so the other one is merged into the reopened line.
const takeOverOpenLine = async (transaction: Transaction, row: LineRow, productId: string) => {
  const [open] = await transaction
    .delete(listItems)
    .where(
      and(
        eq(listItems.menuId, row.menuId),
        eq(listItems.householdId, row.householdId),
        eq(listItems.productId, productId),
        eq(listItems.status, 'open'),
      ),
    )
    .returning();
  const { need, isNeeded, extra } = reopenedNeed(
    partsOfRow(row),
    open === undefined ? undefined : partsOfRow(open),
  );
  return { ...needColumns(need), isNeeded, ...extraColumns(extra) };
};

const reopenLine = async (transaction: Transaction, row: LineRow): Promise<void> => {
  const combined =
    row.productId === null ? {} : await takeOverOpenLine(transaction, row, row.productId);
  await transaction
    .update(listItems)
    .set({ status: 'open', ...coveredColumns(noAmounts), ...combined })
    .where(and(eq(listItems.id, row.id), eq(listItems.householdId, row.householdId)));
  if (row.productId !== null) {
    await saveRecalculatedLists(transaction, row.householdId, [row.menuId]);
  }
};

export const changeStatus = (
  transaction: Transaction,
  row: LineRow,
  status: LineStatus,
): Promise<void> =>
  status === 'open' ? reopenLine(transaction, row) : coverLine(transaction, row, status);
