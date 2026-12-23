import { request } from '@playwright/test';
import { ana, ben, storageStatePath, type Member } from './members';

const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3101';

const saveSession = async (member: Member): Promise<void> => {
  const context = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
  try {
    const response = await context.post('/api/auth/sign-in/email', { data: member });
    if (!response.ok()) {
      throw new Error(`Sign-in through the API failed for a seeded member: ${response.status()}`);
    }
    await context.storageState({ path: storageStatePath(member) });
  } finally {
    await context.dispose();
  }
};

export default async function globalSetup(): Promise<void> {
  await Promise.all([ana, ben].map(saveSession));
}
