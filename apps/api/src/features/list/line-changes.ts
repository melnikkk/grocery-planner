import type { LineChange, ListLine } from '@grocery-planner/shared';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import { DomainError } from '../../platform/domain-error';
import { customColumns, type LineRow } from './line-amounts';
import { findOwnRow, ownLine, selectLine } from './lines';
import { endReturnedMoves, moveColumns } from './moves';
import { changeExtra } from './product-extras';
import { changeStatus } from './status';

type ColumnChange = Exclude<LineChange, { status: unknown } | { extra: unknown }>;

const assertAllowed = (
  { productId, status, isExtra, isNeeded }: LineRow,
  change: Exclude<LineChange, { extra: unknown }>,
): void => {
  const onlyForProductLines =
    'quantity' in change || ('status' in change && change.status === 'at_home');
  if (productId === null && onlyForProductLines) {
    throw new DomainError('conflict', 'NOT_A_PRODUCT_LINE', 'This line is a one-off item');
  }
  if ('quantity' in change && status !== 'open') {
    throw new DomainError('conflict', 'LINE_NOT_OPEN', 'Untick or put back this line first');
  }
  if ('quantity' in change && isExtra && !isNeeded) {
    throw new DomainError('conflict', 'NOT_NEEDED_BY_MENU', 'The menu does not need this line');
  }
  if ('group' in change && status === 'taken') {
    throw new DomainError('conflict', 'LINE_TAKEN', 'Untick this line first');
  }
};

const saveColumns = async (
  transaction: Transaction,
  householdId: string,
  lineId: string,
  change: ColumnChange,
): Promise<void> => {
  const columns = 'quantity' in change ? customColumns(change.quantity) : moveColumns(change.group);
  await transaction.update(listItems).set(columns).where(ownLine(householdId, lineId));
  if ('group' in change) {
    await endReturnedMoves(transaction, ownLine(householdId, lineId));
  }
};

const applyChange = async (
  transaction: Transaction,
  row: LineRow,
  change: LineChange,
): Promise<void> => {
  if ('extra' in change) {
    await changeExtra(transaction, row, change.extra);
    return;
  }
  assertAllowed(row, change);
  if ('group' in change && change.group.kind === 'store') {
    await assertOwnStore(transaction, row.householdId, change.group.storeId);
  }
  if (!('status' in change)) {
    await saveColumns(transaction, row.householdId, row.id, change);
  } else if (change.status !== row.status) {
    // A retried request must not calculate again what was bought.
    await changeStatus(transaction, row, change.status);
  }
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
