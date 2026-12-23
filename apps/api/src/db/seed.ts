import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { demoUser } from '@grocery-planner/shared';
import { inSequence } from '../in-sequence';
import type { Database } from './client';
import { accounts, households, members, users } from './schema';

interface SeedMember {
  email: string;
  name: string;
}

interface SeedHousehold {
  name: string;
  timeZone: string;
  members: ReadonlyArray<SeedMember>;
}

export const seedHouseholds: ReadonlyArray<SeedHousehold> = [
  {
    name: 'Alder household',
    timeZone: 'Europe/Berlin',
    members: [
      { email: demoUser.email, name: 'Ana Alder' },
      { email: 'ben@example.com', name: 'Ben Alder' },
    ],
  },
  {
    name: 'Birch household',
    timeZone: 'America/Toronto',
    members: [
      { email: 'cleo@example.com', name: 'Cleo Birch' },
      { email: 'dan@example.com', name: 'Dan Birch' },
    ],
  },
];

const seedPassword = demoUser.password;

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

const ensureHousehold = async (transaction: Transaction, seed: SeedHousehold): Promise<string> => {
  const [firstMember] = seed.members;
  const [existing] = await transaction
    .select({ householdId: members.householdId })
    .from(members)
    .where(eq(members.email, firstMember?.email ?? ''))
    .limit(1);
  if (existing !== undefined) {
    return existing.householdId;
  }
  const [household] = await transaction
    .insert(households)
    .values({ name: seed.name, timeZone: seed.timeZone })
    .returning({ id: households.id });
  if (household === undefined) {
    throw new Error('Household insert returned no row');
  }
  return household.id;
};

const ensureUser = async (transaction: Transaction, member: SeedMember): Promise<string> => {
  const [created] = await transaction
    .insert(users)
    .values({ name: member.name, email: member.email, emailVerified: true })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (created !== undefined) {
    return created.id;
  }
  const [existing] = await transaction
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, member.email))
    .limit(1);
  if (existing === undefined) {
    throw new Error('Seed user is missing');
  }
  return existing.id;
};

const ensurePassword = async (transaction: Transaction, userId: string): Promise<void> => {
  const credential = and(eq(accounts.userId, userId), eq(accounts.providerId, 'credential'));
  const [account] = await transaction
    .select({ id: accounts.id, password: accounts.password })
    .from(accounts)
    .where(credential)
    .limit(1);
  if (account === undefined) {
    await transaction.insert(accounts).values({
      userId,
      accountId: userId,
      providerId: 'credential',
      password: await hashPassword(seedPassword),
    });
    return;
  }
  const matches =
    account.password !== null &&
    (await verifyPassword({ hash: account.password, password: seedPassword }));
  if (!matches) {
    await transaction
      .update(accounts)
      .set({ password: await hashPassword(seedPassword) })
      .where(eq(accounts.id, account.id));
  }
};

const seedMember = async (
  transaction: Transaction,
  householdId: string,
  member: SeedMember,
): Promise<void> => {
  await transaction
    .insert(members)
    .values({ householdId, email: member.email })
    .onConflictDoNothing({ target: members.email });
  const userId = await ensureUser(transaction, member);
  await ensurePassword(transaction, userId);
  await transaction
    .update(members)
    .set({ userId })
    .where(and(eq(members.email, member.email), isNull(members.userId)));
};

export const seedDevelopmentData = (database: Database): Promise<void> =>
  database.transaction((transaction) =>
    inSequence(seedHouseholds, async (seed) => {
      const householdId = await ensureHousehold(transaction, seed);
      await inSequence(seed.members, (member) => seedMember(transaction, householdId, member));
    }),
  );
