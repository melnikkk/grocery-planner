import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

const authorizationSchema = z.object({
  url: z.url({ protocol: /^https$/, hostname: /^accounts\.google\.com$/ }),
});

export const startGoogleSignIn = async (returnPath: string): Promise<URL> => {
  const { url } = await apiRequest({
    path: '/auth/sign-in/social',
    method: 'POST',
    body: { provider: 'google', callbackURL: returnPath, errorCallbackURL: '/' },
    schema: authorizationSchema,
  });
  return new URL(url);
};

export const signInWithPassword = (email: string, password: string): Promise<unknown> =>
  apiRequest({
    path: '/auth/sign-in/email',
    method: 'POST',
    body: { email, password },
    schema: z.unknown(),
  });

export const signOut = (): Promise<unknown> =>
  apiRequest({ path: '/auth/sign-out', method: 'POST', body: {}, schema: z.unknown() });
