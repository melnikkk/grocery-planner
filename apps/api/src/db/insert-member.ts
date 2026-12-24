import { DomainError } from '../platform/domain-error';
import type { Transaction } from './client';
import { members } from './schema';
import { isUniqueViolation } from './unique-violation';

export class EmailAlreadyUsedError extends DomainError {
  constructor() {
    super(
      'conflict',
      'EMAIL_ALREADY_USED',
      'That email already belongs to a member of a household',
    );
  }
}

export const insertMember = async (
  transaction: Transaction,
  householdId: string,
  email: string,
): Promise<{ id: string }> => {
  try {
    const [member] = await transaction
      .insert(members)
      .values({ householdId, email })
      .returning({ id: members.id });
    if (member === undefined) {
      throw new Error('Member insert returned no row');
    }
    return member;
  } catch (error) {
    throw isUniqueViolation(error, 'members_email_unique') ? new EmailAlreadyUsedError() : error;
  }
};
