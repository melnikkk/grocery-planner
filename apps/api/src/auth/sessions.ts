import { eq } from 'drizzle-orm';
import type { Transaction } from '../db/client';
import { sessions } from '../db/schema';

export const deleteUserSessions = async (
  transaction: Transaction,
  userId: string,
): Promise<void> => {
  await transaction.delete(sessions).where(eq(sessions.userId, userId));
};
