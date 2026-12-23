import type { BrowserContext } from '@playwright/test';
import type { Member } from './members';

export const signInThroughApi = async (
  context: BrowserContext,
  baseURL: string | undefined,
  member: Member,
): Promise<void> => {
  const response = await context.request.post('/api/auth/sign-in/email', {
    data: member,
    headers: { Origin: baseURL ?? '' },
  });
  if (!response.ok()) {
    throw new Error(`Sign-in through the API failed: ${response.status()}`);
  }
};
