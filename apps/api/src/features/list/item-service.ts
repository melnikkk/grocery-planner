import { and, eq } from 'drizzle-orm';
import {
  listPlacementOf,
  type ExtraInput,
  type LineChange,
  type ListLine,
  type Quantity,
} from '@grocery-planner/shared';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import { DomainError, notFound } from '../../platform/domain-error';
import { assertOwnMenu, selectLines } from './lines';

const ownLine = (householdId: string, lineId: string) =>
  and(eq(listItems.id, lineId), eq(listItems.householdId, householdId));

const customColumns = (quantity: Quantity | null) => ({
  customAmount: quantity?.amount ?? null,
  customUnit: quantity?.unit ?? null,
});

const extraColumns = ({ name, quantity, storeId }: ExtraInput) => ({
  name,
  ...customColumns(quantity),
  ...listPlacementOf({ buyFresh: false, storeId }),
});

const findLine = async (
  transaction: Transaction,
  householdId: string,
  lineId: string,
): Promise<ListLine> => {
  const [line] = await selectLines(transaction, ownLine(householdId, lineId));
  if (line === undefined) {
    throw notFound();
  }
  return line;
};

const findOwnRow = async (transaction: Transaction, householdId: string, lineId: string) => {
  const [row] = await transaction
    .select({
      menuId: listItems.menuId,
      productId: listItems.productId,
      status: listItems.status,
    })
    .from(listItems)
    .where(ownLine(householdId, lineId));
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
  input: ExtraInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnMenu(transaction, householdId, menuId);
    await assertOwnStore(transaction, householdId, input.storeId);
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
  input: ExtraInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const { menuId } = await findOwnExtra(transaction, householdId, lineId);
    await assertOwnStore(transaction, householdId, input.storeId);
    await transaction
      .update(listItems)
      .set(extraColumns(input))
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

export const changeLine = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
  change: LineChange,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const row = await findOwnRow(transaction, householdId, lineId);
    if (row.productId === null && ('quantity' in change || change.status === 'at_home')) {
      throw new DomainError('conflict', 'NOT_A_MENU_LINE', 'This line is an extra');
    }
    if ('quantity' in change && row.status !== 'open') {
      throw new DomainError('conflict', 'LINE_NOT_OPEN', 'Untick or put back this line first');
    }
    await transaction
      .update(listItems)
      .set('quantity' in change ? customColumns(change.quantity) : change)
      .where(ownLine(householdId, lineId));
    afterCommit.publish({ topic: 'list', menuId: row.menuId });
    return findLine(transaction, householdId, lineId);
  });
