import type { ListLine, OneOffInput } from '@grocery-planner/shared';
import { assertOwnStore } from '../../db/assert-own-store';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import { DomainError } from '../../platform/domain-error';
import { customColumns, type LineRow } from './line-amounts';
import { isProductLine } from './line-guards';
import { assertOwnMenu, findLine, findOwnRow, ownLine } from './lines';
import { noMove, storeIdOf } from './moves';

const oneOffColumns = ({ name, quantity, group }: OneOffInput) => ({
  name,
  ...customColumns(quantity),
  group: group.kind,
  storeId: storeIdOf(group),
});

export const findOwnOneOff = async (
  transaction: Transaction,
  householdId: string,
  lineId: string,
): Promise<LineRow> => {
  const row = await findOwnRow(transaction, householdId, lineId);
  if (isProductLine(row)) {
    throw new DomainError('conflict', 'NOT_A_ONE_OFF', 'This line is linked to a product');
  }
  return row;
};

export const addOneOff = (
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
      .values({ householdId, menuId, ...oneOffColumns(input) })
      .returning({ id: listItems.id });
    if (added === undefined) {
      throw new Error('One-off insert returned no row');
    }
    afterCommit.publish({ topic: 'list', menuId });
    return findLine(transaction, householdId, added.id);
  });

export const updateOneOff = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
  input: OneOffInput,
): Promise<ListLine> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const { menuId, group, storeId } = await findOwnOneOff(transaction, householdId, lineId);
    await assertOwnStore(transaction, householdId, storeIdOf(input.group));
    const columns = oneOffColumns(input);
    // The form shows the item's own group, so only choosing another one ends a move.
    const ended = columns.group === group && columns.storeId === storeId ? {} : noMove;
    await transaction
      .update(listItems)
      .set({ ...columns, ...ended })
      .where(ownLine(householdId, lineId));
    afterCommit.publish({ topic: 'list', menuId });
    return findLine(transaction, householdId, lineId);
  });

export const deleteOneOff = (
  dependencies: ChangeDependencies,
  householdId: string,
  lineId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const { menuId } = await findOwnOneOff(transaction, householdId, lineId);
    await transaction.delete(listItems).where(ownLine(householdId, lineId));
    afterCommit.publish({ topic: 'list', menuId });
  });
