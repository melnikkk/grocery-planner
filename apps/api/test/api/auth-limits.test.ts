import { Router } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { apiErrorSchema, demoUser } from '@grocery-planner/shared';
import { createAuth } from '../../src/auth/auth';
import { seedDevelopmentData } from '../../src/db/seed';
import { createLogger } from '../../src/platform/logger';
import { countRows, googleConfig, resetAuthTables, signInWithPassword } from '../support/auth-flow';
import { collectInSequence } from '../support/sequence';
import { createTestApp, testAppOrigin } from '../support/test-app';

const databaseUrl = inject('testDatabaseUrl');
const json = { 'Content-Type': 'application/json' };
const sameOrigin = { ...json, Origin: testAppOrigin };
const crossOrigin = { ...json, Origin: 'https://evil.example' };

const signInLimited = createTestApp({
  databaseUrl,
  rateLimits: {
    signIn: { limit: 3, windowMs: 60_000 },
    write: { limit: 1_000, windowMs: 60_000 },
  },
});
const writeLimited = createTestApp({
  databaseUrl,
  rateLimits: {
    signIn: { limit: 1_000, windowMs: 60_000 },
    write: { limit: 3, windowMs: 60_000 },
  },
  routes: {
    mountProtected: (api) => {
      const router = Router();
      router.post('/widgets', (_req, res) => {
        res.status(201).json({});
      });
      router.get('/widgets', (_req, res) => {
        res.json([]);
      });
      api.use(router);
    },
  },
});
const open = createTestApp({ databaseUrl, config: googleConfig });
const googleOnly = createTestApp({ databaseUrl, config: { ...googleConfig, AUTH_MODE: 'google' } });

beforeAll(async () => {
  await resetAuthTables(open.database);
  await seedDevelopmentData(open.database);
});
afterAll(async () => {
  await Promise.all([
    signInLimited.close(),
    writeLimited.close(),
    open.close(),
    googleOnly.close(),
  ]);
});

const postWidget = (agent: ReturnType<typeof request.agent>) =>
  agent.post('/api/widgets').set(json).send({});

describe('rate limits', () => {
  it('answers 429 with Retry-After after too many sign-in attempts from one address', async () => {
    const attempts = await collectInSequence(4, () =>
      request(signInLimited.app)
        .post('/api/auth/sign-in/email')
        .set(sameOrigin)
        .send({ email: demoUser.email, password: 'wrong-password' }),
    );

    expect(attempts.map((response) => response.status)).toEqual([401, 401, 401, 429]);
    const blocked = attempts[3];
    expect(apiErrorSchema.parse(blocked?.body).error.code).toBe('RATE_LIMITED');
    expect(Number(blocked?.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(blocked?.headers['retry-after'])).toBeLessThanOrEqual(60);
  });

  it('keeps counting once blocked, including the correct password', async () => {
    const response = await request(signInLimited.app)
      .post('/api/auth/sign-in/email')
      .set(sameOrigin)
      .send({ email: demoUser.email, password: demoUser.password });
    expect(response.status).toBe(429);
  });

  it('limits writes per signed-in user and leaves reads and other users alone', async () => {
    const { agent: ana } = await signInWithPassword(
      writeLimited.app,
      demoUser.email,
      demoUser.password,
    );
    const { agent: ben } = await signInWithPassword(
      writeLimited.app,
      'ben@example.com',
      demoUser.password,
    );
    const anaWrites = await collectInSequence(4, () => postWidget(ana));

    expect(anaWrites.map((response) => response.status)).toEqual([201, 201, 201, 429]);
    expect(Number(anaWrites[3]?.headers['retry-after'])).toBeGreaterThan(0);
    expect(apiErrorSchema.parse(anaWrites[3]?.body).error.code).toBe('RATE_LIMITED');
    expect((await ana.get('/api/widgets')).status).toBe(200);
    expect((await postWidget(ben)).status).toBe(201);
  });
});

describe('cross-origin requests', () => {
  it('refuses a sign-in from another origin and creates no session', async () => {
    const before = await countRows(open.database);

    const responses = await Promise.all([
      request(open.app)
        .post('/api/auth/sign-in/email')
        .set(crossOrigin)
        .send({ email: demoUser.email, password: demoUser.password }),
      request(open.app)
        .post('/api/auth/sign-in/social')
        .set(crossOrigin)
        .send({ provider: 'google', callbackURL: '/' }),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(apiErrorSchema.parse(response.body).error.code).toBeTruthy();
      expect(response.headers['set-cookie']).toBeUndefined();
    }
    expect(await countRows(open.database)).toEqual(before);
  });

  it('refuses a sign-in that redirects to another origin', async () => {
    const response = await request(open.app)
      .post('/api/auth/sign-in/social')
      .set(sameOrigin)
      .send({ provider: 'google', callbackURL: 'https://evil.example/', errorCallbackURL: '/' });
    expect(response.status).toBe(403);
  });

  it('refuses a sign-out from another origin or without an origin, and keeps the session', async () => {
    const { agent } = await signInWithPassword(open.app, demoUser.email, demoUser.password);

    const fromOtherOrigin = await agent.post('/api/auth/sign-out').set(crossOrigin).send({});
    const withoutOrigin = await agent.post('/api/auth/sign-out').set(json).send({});

    expect(fromOtherOrigin.status).toBe(403);
    expect(withoutOrigin.status).toBe(403);
    expect(apiErrorSchema.parse(fromOtherOrigin.body).error.code).toBeTruthy();
    expect((await agent.get('/api/me')).status).toBe(200);
  });

  it('accepts the same requests from the app origin', async () => {
    const { agent } = await signInWithPassword(open.app, demoUser.email, demoUser.password);
    const response = await agent.post('/api/auth/sign-out').set(sameOrigin).send({});
    expect(response.status).toBe(200);
  });
});

const unusedPaths = (): Array<string> => {
  const auth = createAuth({
    config: open.config,
    database: open.database,
    logger: createLogger({ level: 'silent' }),
  });
  const used = new Set(['/sign-in/social', '/callback/:id', '/sign-out', '/sign-in/email']);
  return Object.values(auth.api)
    .map((endpoint) => (typeof endpoint.path === 'string' ? endpoint.path : ''))
    .filter((path) => path !== '' && !used.has(path));
};

describe('unused Better Auth endpoints', () => {
  it('knows many endpoints it does not use', () => {
    expect(unusedPaths().length).toBeGreaterThan(15);
  });

  it.each(['get', 'post', 'put', 'patch', 'delete'] as const)(
    'answers 404 in the shared shape with %s, signed in or out',
    async (method) => {
      const { agent } = await signInWithPassword(open.app, demoUser.email, demoUser.password);
      const urls = unusedPaths().map((path) => `/api/auth${path.replace(':id', 'google')}`);
      await Promise.all(
        urls.flatMap((url) =>
          [request(open.app), agent].map(async (caller) => {
            const response = await caller[method](url).set(sameOrigin).send({});
            expect([url, response.status]).toEqual([url, 404]);
            expect(apiErrorSchema.parse(response.body).error.code).toBe('NOT_FOUND');
          }),
        ),
      );
    },
  );

  it('does not serve other providers, other methods or look-alike paths', async () => {
    const attempts = await Promise.all([
      request(open.app).get('/api/auth/callback/github'),
      request(open.app).post('/api/auth/callback/google').set(json).send({}),
      request(open.app).get('/api/auth/sign-in/social'),
      request(open.app).post('/api/auth/sign-in/social/').set(json).send({}),
      request(open.app).post('/api/auth/sign-up/email').set(sameOrigin).send({}),
      request(open.app).get('/api/auth'),
    ]);
    expect(attempts.map((response) => response.status)).toEqual([404, 404, 404, 404, 404, 404]);
  });

  it('serves email and password sign-in only in test mode, and no sign-up in any mode', async () => {
    const credentials = { email: demoUser.email, password: demoUser.password };
    const inGoogleMode = await request(googleOnly.app)
      .post('/api/auth/sign-in/email')
      .set(sameOrigin)
      .send(credentials);
    expect(inGoogleMode.status).toBe(404);
    const signUp = await request(open.app)
      .post('/api/auth/sign-up/email')
      .set(sameOrigin)
      .send({ ...credentials, name: 'New Person', email: 'new-person@example.com' });
    expect(signUp.status).toBe(404);
    expect((await countRows(open.database)).users).toBe(4);
  });
});
