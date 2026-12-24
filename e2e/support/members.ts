import { fileURLToPath } from 'node:url';
import { demoUser } from '@grocery-planner/shared';

export const ana = { email: demoUser.email, password: demoUser.password } as const;
export const ben = { email: 'ben@example.com', password: demoUser.password } as const;
export const cleo = { email: 'cleo@example.com', password: demoUser.password } as const;
export const dan = { email: 'dan@example.com', password: demoUser.password } as const;

export type Member = typeof ana | typeof ben | typeof cleo | typeof dan;

export const storageStatePath = (member: Member): string =>
  fileURLToPath(new URL(`../.auth/${member.email.split('@')[0]}.json`, import.meta.url));
