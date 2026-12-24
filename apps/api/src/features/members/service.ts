import { asc, eq } from 'drizzle-orm';
import type { MeResponse } from '@grocery-planner/shared';
import type { AccessContext } from '../../auth/access';
import type { Database } from '../../db/client';
import { households, members, users } from '../../db/schema';
import { DomainError } from '../../platform/domain-error';

const displayName = (name: string | null, email: string): string => name?.trim() || email;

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
    members: rows.map(({ id, email, name }) => ({
      id,
      email,
      displayName: displayName(name, email),
    })),
  };
};
