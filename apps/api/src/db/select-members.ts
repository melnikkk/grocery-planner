import { asc, eq } from 'drizzle-orm';
import type { Member } from '@grocery-planner/shared';
import type { Database, Transaction } from './client';
import { members, users } from './schema';

// A name comes from Google at the first sign-in. Until then the email stands in for it.
export const displayName = (name: string | null, email: string): string => name?.trim() || email;

export const selectMembers = async (
  reader: Database | Transaction,
  householdId: string,
): Promise<Array<Member>> => {
  const rows = await reader
    .select({ id: members.id, email: members.email, name: users.name })
    .from(members)
    .leftJoin(users, eq(users.id, members.userId))
    .where(eq(members.householdId, householdId))
    .orderBy(asc(members.createdAt), asc(members.email));
  return rows.map(({ id, email, name }) => ({ id, email, displayName: displayName(name, email) }));
};
