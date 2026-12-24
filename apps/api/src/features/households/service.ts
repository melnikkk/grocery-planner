import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { memberEmailSchema } from '@grocery-planner/shared';
import type { Database } from '../../db/client';
import { insertHousehold } from '../../db/insert-household';
import { insertMember } from '../../db/insert-member';
import { insertStarterProducts } from '../../db/insert-starter-products';
import { members } from '../../db/schema';
import { DomainError } from '../../platform/domain-error';
import { canonicalTimeZone } from './time-zone';

export const createHouseholdInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: memberEmailSchema,
  timeZone: z
    .string()
    .trim()
    .transform((value, context) => {
      const zone = canonicalTimeZone(value);
      if (zone === undefined) {
        context.addIssue({ code: 'custom', message: 'is not a known IANA time zone' });
        return z.NEVER;
      }
      return zone;
    }),
});

export type CreateHouseholdInput = z.output<typeof createHouseholdInputSchema>;

export const createHousehold = (
  database: Database,
  input: CreateHouseholdInput,
): Promise<{ id: string }> =>
  database.transaction(async (transaction) => {
    const household = await insertHousehold(transaction, input);
    await insertMember(transaction, household.id, input.email);
    return household;
  });

export const addStarterProducts = (database: Database, memberEmail: string): Promise<number> =>
  database.transaction(async (transaction) => {
    const [member] = await transaction
      .select({ householdId: members.householdId })
      .from(members)
      .where(eq(members.email, memberEmail));
    if (member === undefined) {
      throw new DomainError('not-found', 'NOT_FOUND', 'No household has a member with that email');
    }
    return insertStarterProducts(transaction, member.householdId);
  });
