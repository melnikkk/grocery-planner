import { and, eq } from 'drizzle-orm';
import {
  type OneOffInput,
  type LineChange,
  type ListLine,
  type Quantity,
} from '@grocery-planner/shared';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import { DomainError, notFound } from '../../platform/domain-error';
import type { LineRow } from './line-amounts';
import { assertOwnMenu, selectLines } from './lines';
import { endReturnedMoves, moveColumns, noMove, storeIdOf } from './moves';
import { changeStatus } from './status';

const ownLine = (householdId: string, lineId: string) =>
  and(eq(listItems.id, lineId), eq(listItems.householdId, householdId));

const customColumns = (quantity: Quantity | null) => ({
  customAmount: quantity?.amount ?? null,
  customUnit: quantity?.unit ?? null,
});

const extraColumns = ({ name, quantity, group }: OneOffInput) => ({
  name,
  ...customColumns(quantity),
  group: group.kind,
  storeId: storeIdOf(group),
});

const selectLine = async (
  transaction: Transaction,
  householdId: string,
  lineId: string,
): Promise<ListLine | undefined> => {
  const [line] = await selectLines(transaction, ownLine(householdId, lineId));
  return line;
};

const findLine = async (
  transaction: Transaction,
  householdId: string,
  lineId: string,
): Promise<ListLine> => {
  const line = await selectLine(transaction, householdId, lineId);
  if (line === undefined) {
    throw notFound();
  }
  return line;
};

const findOwnRow = async (transaction: Transaction, householdId: string, lineId: string) => {
  const [row] = await transaction.select().from(listItems).where(ownLine(householdId, lineId));
  if (row === undefined) {
    throw notFound();
  }
  return row;
};

const findOwnExtra = async (transaction: Transaction, householdId: string, lineId: string) => {
  const row = await findOwnRow(transaction, householdId, lineId);
  if (row.productId !== null) {
    throw new DomainError('conflict', 'NOT_AN_EXTRA', 'This line comes from the menu');
  }
  return row;
};

export const addExtra = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  input: OneOffInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnMenu(transaction, householdId, menuId);
    await assertOwnStore(transaction, householdId, storeIdOf(input.group));
    const [added] = await transaction
      .insert(listItems)
      .values({ householdId, menuId, ...extraColumns(input) })
      .returning({ id: listItems.id });
    if (added === undefined) {
      throw new Error('Extra insert returned no row');
    }
    afterCommit.publish({ topic: 'list', menuId });
    return findLine(transaction, householdId, added.id);
  });

export const updateExtra = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
  input: OneOffInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const { menuId, group, storeId } = await findOwnExtra(transaction, householdId, lineId);
    await assertOwnStore(transaction, householdId, storeIdOf(input.group));
    const columns = extraColumns(input);
    // The form shows the extra's own group, so only choosing another one ends a move.
    const ended = columns.group === group && columns.storeId === storeId ? {} : noMove;
    await transaction
      .update(listItems)
      .set({ ...columns, ...ended })
      .where(ownLine(householdId, lineId));
    afterCommit.publish({ topic: 'list', menuId });
    return findLine(transaction, householdId, lineId);
  });

export const deleteExtra = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const { menuId } = await findOwnExtra(transaction, householdId, lineId);
    await transaction.delete(listItems).where(ownLine(householdId, lineId));
    afterCommit.publish({ topic: 'list', menuId });
  });

const assertAllowed = ({ productId, status }: LineRow, change: LineChange): void => {
  const onlyForMenuLines =
    'quantity' in change || ('status' in change && change.status === 'at_home');
  if (productId === null && onlyForMenuLines) {
    throw new DomainError('conflict', 'NOT_A_MENU_LINE', 'This line is an extra');
  }
  if ('quantity' in change && status !== 'open') {
    throw new DomainError('conflict', 'LINE_NOT_OPEN', 'Untick or put back this line first');
  }
  if ('group' in change && status === 'taken') {
    throw new DomainError('conflict', 'LINE_TAKEN', 'Untick this line first');
  }
};

const saveColumns = async (
  transaction: Transaction,
  householdId: string,
  lineId: string,
  change: Exclude<LineChange, { status: unknown } | { extra: unknown }>,
): Promise<void> => {
  const columns = 'quantity' in change ? customColumns(change.quantity) : moveColumns(change.group);
  await transaction.update(listItems).set(columns).where(ownLine(householdId, lineId));
  if ('group' in change) {
    await endReturnedMoves(transaction, ownLine(householdId, lineId));
  }
};

// Null when the change took the line off the list: a reopened line that nothing needs.
export const changeLine = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
  change: LineChange,
): Promise<ListLine | null> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const row = await findOwnRow(transaction, householdId, lineId);
    if ('extra' in change) {
      throw new DomainError('conflict', 'NO_EXTRA', 'This line has no extra');
    }
    assertAllowed(row, change);
    if ('group' in change && change.group.kind === 'store') {
      await assertOwnStore(transaction, householdId, change.group.storeId);
    }
    if (!('status' in change)) {
      await saveColumns(transaction, householdId, lineId, change);
    } else if (change.status !== row.status) {
      // A retried request must not calculate again what was bought.
      await changeStatus(transaction, row, change.status);
    }
    afterCommit.publish({ topic: 'list', menuId: row.menuId });
    return (await selectLine(transaction, householdId, lineId)) ?? null;
  });
