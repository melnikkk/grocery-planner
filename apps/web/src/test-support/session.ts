import type { SessionValue } from '@/auth/session-context';

export const session: SessionValue = {
  me: {
    user: {
      id: '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f',
      email: 'ana@example.com',
      displayName: 'Ana',
    },
    household: { id: '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', name: 'Home', timeZone: 'UTC' },
    members: [],
  },
  signOut: () => Promise.resolve(),
};
