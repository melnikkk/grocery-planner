import { and, asc, eq } from 'drizzle-orm';
import type { Member, MeResponse } from '@grocery-planner/shared';
import type { AccessContext } from '../../auth/access';
import { deleteUserSessions } from '../../auth/sessions';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { insertMember } from '../../db/insert-member';
import { households, members, users } from '../../db/schema';
import { DomainError } from '../../platform/domain-error';

const displayName = (name: string | null, email: string): string => name?.trim() || email;

const toMember = ({
  id,
  email,
  name,
}: {
  id: string;
  email: string;
  name: string | null;
}): Member => ({ id, email, displayName: displayName(name, email) });

export const loadMe = async (
  database: Database,
  { user, householdId }: AccessContext,
): Promise<MeResponse> => {
  const [household] = await database
    .select({ id: households.id, name: households.name, timeZone: households.timeZone })
    .from(households)
    .where(eq(households.id, householdId))
    .limit(1);
  if (household === undefined) {
    throw new DomainError('not-found', 'NOT_FOUND', 'Not found');
  }
  const rows = await database
    .select({ id: members.id, email: members.email, name: users.name })
    .from(members)
    .leftJoin(users, eq(users.id, members.userId))
    .where(eq(members.householdId, householdId))
    .orderBy(asc(members.createdAt), asc(members.email));
  return {
    user: { id: user.id, email: user.email, displayName: displayName(user.name, user.email) },
    household,
    members: rows.map(toMember),
  };
};

export const addMember = (
  dependencies: ChangeDependencies,
  householdId: string,
  email: string,
): Promise<Member> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const { id } = await insertMember(transaction, householdId, email);
    afterCommit.publish({ topic: 'household' });
    return toMember({ id, email, name: null });
  });

const memberIdsOf = async (
  transaction: Transaction,
  householdId: string,
): Promise<Array<string>> => {
  const rows = await transaction
    .select({ id: members.id })
    .from(members)
    .where(eq(members.householdId, householdId));
  return rows.map(({ id }) => id);
};

const assertCanRemove = (memberIds: ReadonlyArray<string>, memberId: string): void => {
  if (!memberIds.includes(memberId)) {
    throw new DomainError('not-found', 'NOT_FOUND', 'Not found');
  }
  if (memberIds.length === 1) {
    throw new DomainError(
      'conflict',
      'LAST_MEMBER',
      'The last member of a household cannot be removed',
    );
  }
};

const deleteMember = async (
  transaction: Transaction,
  householdId: string,
  memberId: string,
): Promise<{ userId: string | null }> => {
  const [removed] = await transaction
    .delete(members)
    .where(and(eq(members.id, memberId), eq(members.householdId, householdId)))
    .returning({ userId: members.userId });
  if (removed === undefined) {
    throw new Error('Member delete returned no row');
  }
  return removed;
};

export const removeMember = (
  dependencies: ChangeDependencies,
  householdId: string,
  memberId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    assertCanRemove(await memberIdsOf(transaction, householdId), memberId);
    const { userId } = await deleteMember(transaction, householdId, memberId);
    if (userId !== null) {
      await deleteUserSessions(transaction, userId);
      afterCommit.closeUser(userId);
    }
    afterCommit.publish({ topic: 'household' });
  });
