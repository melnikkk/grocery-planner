import request from 'supertest';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { healthResponseSchema } from '@grocery-planner/shared';
import { createTestApp } from '../support/test-app';

const { app, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });

afterAll(close);

describe('GET /api/health', () => {
  it('returns 200 when the database answers', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(healthResponseSchema.parse(response.body)).toEqual({ status: 'ok' });
    expect(response.headers['x-request-id']).toBeTruthy();
  });
});
