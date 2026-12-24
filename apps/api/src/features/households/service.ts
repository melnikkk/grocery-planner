import { z } from 'zod';
import type { Database } from '../../db/client';
import { households, members } from '../../db/schema';
import { isUniqueViolation } from '../../db/unique-violation';
import { DomainError } from '../../platform/domain-error';
import { canonicalTimeZone } from './time-zone';

export const createHouseholdInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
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

export class EmailAlreadyUsedError extends DomainError {
  constructor() {
    super(
      'conflict',
      'EMAIL_ALREADY_USED',
      'That email already belongs to a member of a household',
    );
  }
}

export const createHousehold = async (
  database: Database,
  input: CreateHouseholdInput,
): Promise<{ id: string }> => {
  try {
    return await database.transaction(async (transaction) => {
      const [household] = await transaction
        .insert(households)
        .values({ name: input.name, timeZone: input.timeZone })
        .returning({ id: households.id });
      if (household === undefined) {
        throw new Error('Household insert returned no row');
      }
      await transaction.insert(members).values({ householdId: household.id, email: input.email });
      return household;
    });
  } catch (error) {
    throw isUniqueViolation(error, 'members_email_unique') ? new EmailAlreadyUsedError() : error;
  }
};
