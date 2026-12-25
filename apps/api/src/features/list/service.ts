import { and, eq, or } from 'drizzle-orm';
import type { ListLine } from '@grocery-planner/shared';
import type { AfterCommit } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { listItems } from '../../db/schema';
import { announceLists } from './announce-lists';
import { assertOwnMenu, menusWithLines, selectLines } from './lines';
import { endReturnedMoves, moveColumns } from './moves';

export const findList = async (
  database: Database,
  householdId: string,
  menuId: string,
): Promise<Array<ListLine>> => {
  await assertOwnMenu(database, householdId, menuId);
  return selectLines(
    database,
    and(eq(listItems.menuId, menuId), eq(listItems.householdId, householdId)),
  );
};

// Lists read store names when shown, so a renamed store only has to be announced.
export const announceListsWithStore = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  storeId: string,
): Promise<void> => {
  const condition = or(eq(listItems.storeId, storeId), eq(listItems.movedStoreId, storeId));
  announceLists(afterCommit, await menusWithLines(transaction, householdId, condition));
};

export const moveStoreLinesToAny = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  storeId: string,
): Promise<void> => {
  const ofHousehold = eq(listItems.householdId, householdId);
  const movedThere = await transaction
    .update(listItems)
    .set(moveColumns({ kind: 'any' }))
    .where(and(eq(listItems.movedStoreId, storeId), ofHousehold))
    .returning({ menuId: listItems.menuId });
  const normallyThere = await transaction
    .update(listItems)
    .set({ group: 'any', storeId: null })
    .where(and(eq(listItems.storeId, storeId), ofHousehold))
    .returning({ menuId: listItems.menuId });
  await endReturnedMoves(transaction, ofHousehold);
  const changed = [...movedThere, ...normallyThere].map(({ menuId }) => menuId);
  announceLists(afterCommit, [...new Set(changed)]);
};
