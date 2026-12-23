import type { Express } from 'express';
import request from 'supertest';
import { z } from 'zod';
import type { Database } from '../../src/db/client';
import { testAppOrigin } from './test-app';
import type { GoogleIdentity, GoogleStandIn } from './google-stand-in';

const json = { 'Content-Type': 'application/json', Origin: testAppOrigin };

export const googleConfig = {
  GOOGLE_CLIENT_ID: 'stand-in-client-id',
  GOOGLE_CLIENT_SECRET: 'stand-in-client-secret',
};

const authTables = [
  'verifications',
  'sessions',
  'accounts',
  'members',
  'users',
  'households',
] as const;

export const resetAuthTables = async (database: Database): Promise<void> => {
  await database.$client.query(`truncate table ${authTables.join(', ')} restart identity cascade`);
};

export const countRows = async (database: Database): Promise<Record<string, number>> => {
  const counts = await Promise.all(
    authTables.map(async (table) => {
      const { rows } = await database.$client.query<{ count: string }>(
        `select count(*) from ${table}`,
      );
      return [table, Number(rows[0]?.count)] as const;
    }),
  );
  return Object.fromEntries(counts);
};

const authorizationResponseSchema = z.object({ url: z.url() });

export interface GoogleSignInResult {
  agent: ReturnType<typeof request.agent>;
  callbackStatus: number;
  location: string;
  setCookie: ReadonlyArray<string>;
}

export const signInWithGoogle = async (
  app: Express,
  googleStandIn: GoogleStandIn,
  identity: GoogleIdentity,
  agent: ReturnType<typeof request.agent> = request.agent(app),
): Promise<GoogleSignInResult> => {
  googleStandIn.respondWith(identity);
  const start = await agent
    .post('/api/auth/sign-in/social')
    .set(json)
    .send({ provider: 'google', callbackURL: '/', errorCallbackURL: '/' });
  const authorizationUrl = new URL(authorizationResponseSchema.parse(start.body).url);
  const state = authorizationUrl.searchParams.get('state') ?? '';
  const callback = await agent
    .get('/api/auth/callback/google')
    .query({ code: 'stand-in-code', state })
    .redirects(0);
  return {
    agent,
    callbackStatus: callback.status,
    location: String(callback.headers.location),
    setCookie: [callback.headers['set-cookie'] ?? []].flat(),
  };
};

export const signInWithPassword = async (
  app: Express,
  email: string,
  password: string,
  agent: ReturnType<typeof request.agent> = request.agent(app),
) => {
  const response = await agent.post('/api/auth/sign-in/email').set(json).send({ email, password });
  return { agent, response };
};
