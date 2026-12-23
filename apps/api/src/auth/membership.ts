import { and, eq, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/client';
import { members } from '../db/schema';

export interface IdentifiedUser {
  id: string;
  email: string;
  emailVerified: boolean;
}

export interface MemberRecord {
  id: string;
  householdId: string;
}

const memberColumns = { id: members.id, householdId: members.householdId };

export const isEmailInMembers = async (database: Database, email: string): Promise<boolean> => {
  const [match] = await database
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.email, email.toLowerCase()), isNull(members.userId)))
    .limit(1);
  return match !== undefined;
};

export const canSignIn = async (database: Database, user: IdentifiedUser): Promise<boolean> => {
  const claimableByEmail = and(eq(members.email, user.email.toLowerCase()), isNull(members.userId));
  const [match] = await database
    .select({ id: members.id })
    .from(members)
    .where(or(eq(members.userId, user.id), user.emailVerified ? claimableByEmail : undefined))
    .limit(1);
  return match !== undefined;
};

export const findMemberAndLink = async (
  database: Database,
  user: IdentifiedUser,
): Promise<MemberRecord | undefined> => {
  const findLinked = async (): Promise<MemberRecord | undefined> => {
    const [linked] = await database
      .select(memberColumns)
      .from(members)
      .where(eq(members.userId, user.id))
      .limit(1);
    return linked;
  };

  const linked = await findLinked();
  if (linked !== undefined || !user.emailVerified) {
    return linked;
  }
  const [claimed] = await database
    .update(members)
    .set({ userId: user.id })
    .where(and(eq(members.email, user.email.toLowerCase()), isNull(members.userId)))
    .returning(memberColumns);
  return claimed ?? (await findLinked());
};
