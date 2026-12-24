import type { Router } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { apiErrorSchema, healthResponseSchema } from '@grocery-planner/shared';
import { DomainError } from '../platform/domain-error';
import { validate } from '../platform/http/errors';
import { createTestApp, unreachableDatabaseUrl } from '../../test/support/test-app';

const mountRoutes = (api: Router): void => {
  api.post('/items', (req, res) => {
    const body = validate(z.object({ name: z.string().min(1) }), req.body);
    res.status(201).json({ received: body.name.length });
  });
  api.get('/things/:id', (_req, res) => {
    res.json({});
  });
  api.get('/teapot', () => {
    throw Object.assign(new Error('teapot'), { status: 418 });
  });
  api.get('/missing', () => {
    throw new DomainError('not-found', 'NOT_FOUND', 'Not found');
  });
  api.get('/refused', () => {
    throw new DomainError('conflict', 'LAST_ONE', 'Keep one', { count: 1 });
  });
  api.get('/boom', () => {
    throw new Error('secret detail: person@example.com');
  });
};

const open: Array<() => Promise<void>> = [];

const setup = async () => {
  const testApp = createTestApp({
    databaseUrl: await unreachableDatabaseUrl(),
    routes: { mountPublic: mountRoutes },
  });
  open.push(testApp.close);
  return testApp;
};

afterEach(async () => {
  await Promise.all(open.splice(0).map((close) => close()));
});

describe('error responses', () => {
  it('rejects invalid input with 400 and the shared shape', async () => {
    const { app } = await setup();
    const response = await request(app).post('/api/items').send({ name: '' });
    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.issues[0].path).toBe('name');
  });

  it('rejects malformed JSON with 400', async () => {
    const { app } = await setup();
    const response = await request(app)
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).error.code).toBe('INVALID_JSON');
  });

  it('rejects a body over 100 kB with 413', async () => {
    const { app } = await setup();
    const response = await request(app)
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ name: 'x'.repeat(100 * 1024) }));
    expect(response.status).toBe(413);
    expect(apiErrorSchema.parse(response.body).error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('accepts a body just under the limit', async () => {
    const { app } = await setup();
    const response = await request(app)
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ name: 'x'.repeat(100 * 1024 - 20) }));
    expect(response.status).toBe(201);
  });

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x'])(
    'rejects a write with content type %s with 415',
    async (contentType) => {
      const { app } = await setup();
      const response = await request(app)
        .post('/api/items')
        .set('Content-Type', contentType)
        .send('name=a');
      expect(response.status).toBe(415);
      expect(apiErrorSchema.parse(response.body).error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    },
  );

  it('rejects a write with no content type with 415, including DELETE', async () => {
    const { app } = await setup();
    const responses = await Promise.all([
      request(app).post('/api/items'),
      request(app).delete('/api/items/1'),
    ]);
    expect(responses.map((response) => response.status)).toEqual([415, 415]);
  });

  it('rejects an undecodable path parameter with 400, without logging an unhandled error', async () => {
    const { app, logs } = await setup();
    const response = await request(app).get('/api/things/%ff');
    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).error.code).toBe('BAD_REQUEST');
    expect(logs.some((line) => line.msg === 'unhandled error')).toBe(false);
  });

  it.each([
    ['missing', 404, { code: 'NOT_FOUND', message: 'Not found', details: {} }],
    ['refused', 409, { code: 'LAST_ONE', message: 'Keep one', details: { count: 1 } }],
  ])('answers a domain error from /%s with %i', async (path, status, error) => {
    const { app } = await setup();
    const response = await request(app).get(`/api/${path}`);
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ error });
  });

  it('still treats other errors that carry a status as unexpected', async () => {
    const { app } = await setup();
    const response = await request(app).get('/api/teapot');
    expect(response.status).toBe(500);
  });

  it('returns 404 in the shared shape for unknown paths outside the API', async () => {
    const { app } = await setup();
    const response = await request(app).get('/nope');
    expect(response.status).toBe(404);
    expect(apiErrorSchema.parse(response.body).error.code).toBe('NOT_FOUND');
  });

  it('asks signed-out callers to sign in on unknown API routes instead of revealing them', async () => {
    const { app } = await setup();
    const responses = await Promise.all([
      request(app).get('/api/nope'),
      request(app).get('/api'),
      request(app).post('/api/nope').set('Content-Type', 'application/json').send({}),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(apiErrorSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('hides the cause of an unexpected error, returns a request ID found in the logs', async () => {
    const { app, logs } = await setup();
    const response = await request(app).get('/api/boom');
    expect(response.status).toBe(500);
    const { error } = apiErrorSchema.parse(response.body);
    expect(error.code).toBe('INTERNAL_ERROR');
    const requestId = response.headers['x-request-id'];
    expect(error.details.requestId).toBe(requestId);
    expect(JSON.stringify(response.body)).not.toMatch(/secret detail|person@example|\sat\s/);
    const errorLog = logs.find((line) => line.msg === 'unhandled error');
    expect(errorLog?.requestId).toBe(requestId);
    expect(errorLog?.err).toMatchObject({ type: 'Error' });
    expect(JSON.stringify(logs)).not.toContain('person@example.com');
  });
});

describe('request context', () => {
  it('creates a request ID per response and ignores the one the client sends', async () => {
    const { app } = await setup();
    const first = await request(app).get('/api/nope').set('X-Request-Id', 'client-chosen');
    const second = await request(app).get('/api/nope');
    expect(first.headers['x-request-id']).not.toBe('client-chosen');
    expect(first.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(second.headers['x-request-id']).not.toBe(first.headers['x-request-id']);
  });

  it('logs requests without query strings', async () => {
    const { app, logs } = await setup();
    await request(app).get('/api/nope?email=person@example.com&token=abc');
    const line = logs.find((entry) => entry.msg === 'request completed');
    expect(line).toMatchObject({ method: 'GET', path: '/api/nope', status: 401 });
    expect(JSON.stringify(logs)).not.toMatch(/person@example|token=abc/);
  });
});

describe('security headers', () => {
  it('sends a content security policy without inline scripts', async () => {
    const { app } = await setup();
    const response = await request(app).get('/api/nope');
    const policy = String(response.headers['content-security-policy']);
    const scriptSource = policy.split(';').find((directive) => directive.startsWith('script-src '));
    expect(scriptSource).toBe("script-src 'self'");
    expect(policy).toContain("script-src-attr 'none'");
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('GET /api/health with an unreachable database', () => {
  it('answers 503 in the shared shape, promptly', async () => {
    const { app, logs } = await setup();
    const startedAt = performance.now();
    const response = await request(app).get('/api/health');
    expect(performance.now() - startedAt).toBeLessThan(3_000);
    expect(response.status).toBe(503);
    expect(apiErrorSchema.parse(response.body).error.code).toBe('DATABASE_UNAVAILABLE');
    expect(healthResponseSchema.safeParse(response.body).success).toBe(false);
    expect(logs.find((line) => line.msg === 'health check failed')?.err).toMatchObject({
      code: 'ECONNREFUSED',
    });
  });
});
