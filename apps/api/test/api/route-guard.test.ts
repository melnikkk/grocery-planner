import { Router } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { apiErrorSchema, demoUser } from '@grocery-planner/shared';
import { accessOf } from '../../src/auth/access';
import { seedDevelopmentData } from '../../src/db/seed';
import { resetAuthTables, signInWithPassword } from '../support/auth-flow';
import { discoverRoutes } from '../support/route-discovery';
import { createTestApp } from '../support/test-app';

const deliberatelyPublic = new Set([
  'GET /api/health',
  'GET /api/sign-in-options',
  'GET /api/open-for-the-test',
]);

const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  routes: {
    mountPublic: (api) => {
      api.get('/open-for-the-test', (_req, res) => {
        res.json({ open: true });
      });
    },
    mountProtected: (api) => {
      const router = Router();
      router.get('/widgets/:id', (_req, res) => {
        res.json({ householdId: accessOf(res).householdId });
      });
      router.post('/widgets', (_req, res) => {
        res.status(201).json({});
      });
      router.patch('/widgets/:id', (_req, res) => {
        res.json({});
      });
      router.delete('/widgets/:id', (_req, res) => {
        res.status(204).end();
      });
      api.use(router);
    },
  },
});

beforeAll(async () => {
  await resetAuthTables(database);
  await seedDevelopmentData(database);
});
afterAll(close);

const apiRoutes = discoverRoutes(app).filter((route) => route.path.startsWith('/api/'));
const signedOutCall = (method: string, url: string) => {
  switch (method) {
    case 'GET':
      return request(app).get(url);
    case 'POST':
      return request(app).post(url);
    case 'PUT':
      return request(app).put(url);
    case 'PATCH':
      return request(app).patch(url);
    case 'DELETE':
      return request(app).delete(url);
    default:
      throw new Error(`Unsupported method ${method}`);
  }
};

const urlFor = (path: string): string => path.replaceAll(/:[A-Za-z]+/g, '1');

describe('access to API routes', () => {
  it('discovers the routes it is about to check', () => {
    const labels = apiRoutes.map((route) => `${route.method} ${route.path}`);
    expect(labels).toEqual(
      expect.arrayContaining([
        'GET /api/health',
        'GET /api/me',
        'GET /api/widgets/:id',
        'POST /api/widgets',
        'GET /api/open-for-the-test',
      ]),
    );
  });

  it('answers 401 on every registered route that was not deliberately made public', async () => {
    const guarded = apiRoutes.filter(
      (route) => !deliberatelyPublic.has(`${route.method} ${route.path}`),
    );
    expect(guarded.length).toBeGreaterThanOrEqual(5);

    await Promise.all(
      guarded.map(async (route) => {
        const response = await signedOutCall(route.method, urlFor(route.path))
          .set('Content-Type', 'application/json')
          .send(route.method === 'GET' ? undefined : {});
        expect(
          response.status,
          `${route.method} ${route.path} must reject signed-out callers`,
        ).toBe(401);
        expect(apiErrorSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
      }),
    );
  });

  it('keeps the deliberately public routes open', async () => {
    const results = await Promise.all(
      [...deliberatelyPublic].map((label) => request(app).get(label.replace('GET ', ''))),
    );
    expect(results.map((response) => response.status)).toEqual([200, 200, 200]);
  });

  it('lets a signed-in member reach a protected route, scoped to their household', async () => {
    const { agent } = await signInWithPassword(app, demoUser.email, demoUser.password);

    const response = await agent.get('/api/widgets/1');

    expect(response.status).toBe(200);
    const me = await agent.get('/api/me');
    expect(response.body).toEqual({ householdId: me.body.household.id });
  });
});
