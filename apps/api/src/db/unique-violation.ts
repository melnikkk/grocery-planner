import { z } from 'zod';

const uniqueViolationCode = '23505';

const databaseErrorSchema = z.object({ code: z.string(), constraint: z.string().optional() });

export const isUniqueViolation = (error: unknown, constraint: string): boolean => {
  const cause = databaseErrorSchema.safeParse(error instanceof Error ? error.cause : undefined);
  return (
    cause.success && cause.data.code === uniqueViolationCode && cause.data.constraint === constraint
  );
};
