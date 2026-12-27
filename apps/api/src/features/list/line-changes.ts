import type { LineChange, ListLine } from '@grocery-planner/shared';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { DomainError } from '../../platform/domain-error';
import { customColumns, type LineRow } from './line-amounts';
import { assertOpen, assertProductLine } from './line-guards';
import { findOwnRow, ownLine, selectLine, updateLine } from './lines';
import { endReturnedMoves, moveColumns, storeIdOf } from './moves';
import { changeExtra } from './product-extras';
import { changeStatus } from './status';

type Change<Key extends string> = Extract<LineChange, Record<Key, unknown>>[Key];

const changeLineStatus = async (
  transaction: Transaction,
  row: LineRow,
  status: Change<'status'>,
): Promise<void> => {
  if (status === 'at_home') {
    assertProductLine(row);
  }
  // A retried request must not calculate again what was bought.
  if (status !== row.status) {
    await changeStatus(transaction, row, status);
  }
};

const changeManualAmount = async (
  transaction: Transaction,
  row: LineRow,
  quantity: Change<'quantity'>,
): Promise<void> => {
  assertProductLine(row);
  assertOpen(row);
  if (row.isExtra && !row.isNeeded) {
    throw new DomainError('conflict', 'NOT_NEEDED_BY_MENU', 'The menu does not need this line');
  }
  await updateLine(transaction, row, customColumns(quantity));
};

const moveLine = async (
  transaction: Transaction,
  row: LineRow,
  group: Change<'group'>,
): Promise<void> => {
  if (row.status === 'taken') {
    throw new DomainError('conflict', 'LINE_TAKEN', 'Untick this line first');
  }
  await assertOwnStore(transaction, row.householdId, storeIdOf(group));
  await updateLine(transaction, row, moveColumns(group));
  await endReturnedMoves(transaction, ownLine(row.householdId, row.id));
};

const applyChange = (transaction: Transaction, row: LineRow, change: LineChange): Promise<void> => {
  if ('status' in change) {
    return changeLineStatus(transaction, row, change.status);
  }
  if ('quantity' in change) {
    return changeManualAmount(transaction, row, change.quantity);
  }
  if ('group' in change) {
    return moveLine(transaction, row, change.group);
  }
  return changeExtra(transaction, row, change.extra);
};

// Null when the change took the line off the list.
export const changeLine = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
  change: LineChange,
): Promise<ListLine | null> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const row = await findOwnRow(transaction, householdId, lineId);
    await applyChange(transaction, row, change);
    afterCommit.publish({ topic: 'list', menuId: row.menuId });
    return (await selectLine(transaction, householdId, lineId)) ?? null;
  });
