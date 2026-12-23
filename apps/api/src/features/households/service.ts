import { z } from 'zod';
import type { Database } from '../../db/client';
import { households, members } from '../../db/schema';

const ianaNamePattern = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/;

const knownTimeZones = new Map(
  [...Intl.supportedValuesOf('timeZone'), 'UTC'].map((zone) => [zone.toLowerCase(), zone]),
);

const canonicalTimeZone = (value: string): string | undefined => {
  if (!ianaNamePattern.test(value)) {
    return undefined;
  }
  try {
    const { timeZone } = Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions();
    return knownTimeZones.get(value.toLowerCase()) ?? (timeZone === '' ? undefined : value);
  } catch {
    return undefined;
  }
};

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

export class EmailAlreadyUsedError extends Error {
  constructor() {
    super('That email already belongs to a member of a household');
  }
}

const uniqueViolationCode = '23505';

const isEmailTaken = (error: unknown): boolean => {
  const cause: unknown = error instanceof Error ? error.cause : undefined;
  const details = z
    .object({ code: z.string(), constraint: z.string().optional() })
    .safeParse(cause);
  return (
    details.success &&
    details.data.code === uniqueViolationCode &&
    details.data.constraint === 'members_email_unique'
  );
};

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
    throw isEmailTaken(error) ? new EmailAlreadyUsedError() : error;
  }
};
