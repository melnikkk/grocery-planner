import { z } from 'zod';
import { memberEmailSchema } from '@grocery-planner/shared';
import type { Database } from '../../db/client';
import { insertMember } from '../../db/insert-member';
import { households } from '../../db/schema';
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
    const [household] = await transaction
      .insert(households)
      .values({ name: input.name, timeZone: input.timeZone })
      .returning({ id: households.id });
    if (household === undefined) {
      throw new Error('Household insert returned no row');
    }
    await insertMember(transaction, household.id, input.email);
    return household;
  });
