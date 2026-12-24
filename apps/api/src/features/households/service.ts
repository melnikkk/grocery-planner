import { z } from 'zod';
import { memberEmailSchema } from '@grocery-planner/shared';
import type { Database } from '../../db/client';
import { insertHousehold } from '../../db/insert-household';
import { insertMember } from '../../db/insert-member';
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
