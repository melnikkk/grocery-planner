import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { GroupTarget } from '@grocery-planner/shared';
import type { Transaction } from '../../db/client';
import { listItems } from '../../db/schema';

export const noMove = { movedGroup: null, movedStoreId: null };

export const storeIdOf = (target: GroupTarget): string | null =>
  target.kind === 'store' ? target.storeId : null;

export const moveColumns = (target: GroupTarget) => ({
  movedGroup: target.kind,
  movedStoreId: storeIdOf(target),
});

// A move to the normal group returns the line. Call this after either group changes.
export const endReturnedMoves = async (
  transaction: Transaction,
  condition: SQL | undefined,
): Promise<void> => {
  await transaction
    .update(listItems)
    .set(noMove)
    .where(
      and(
        condition,
        eq(listItems.movedGroup, listItems.group),
        sql`${listItems.movedStoreId} is not distinct from ${listItems.storeId}`,
      ),
    );
};
