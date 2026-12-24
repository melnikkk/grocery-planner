import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '@grocery-planner/shared';
import { createTestApp, unreachableDatabaseUrl } from '../../../../test/support/test-app';

const html = 'text/html';
const indexHtml = '<!doctype html><title>app</title>';
let webRoot = '';
const open: Array<() => Promise<void>> = [];

beforeAll(() => {
  webRoot = mkdtempSync(join(tmpdir(), 'web-app-test-'));
  mkdirSync(join(webRoot, 'assets'));
  writeFileSync(join(webRoot, 'index.html'), indexHtml);
  writeFileSync(join(webRoot, 'assets', 'app-abc123.js'), 'export {};');
  writeFileSync(join(webRoot, 'manifest.webmanifest'), '{}');
});

afterAll(() => {
  rmSync(webRoot, { recursive: true, force: true });
});

afterEach(async () => {
  await Promise.all(open.splice(0).map((close) => close()));
});

const setup = async (withWebRoot = true) => {
  const testApp = createTestApp({
    databaseUrl: await unreachableDatabaseUrl(),
    webRoot: withWebRoot ? webRoot : undefined,
  });
  open.push(testApp.close);
  return testApp.app;
};

describe('serving the built web app', () => {
  it.each(['/', '/recipes', '/menus/some/deep/path'])(
    'answers HTML navigation to %s with index.html, never cached',
    async (path) => {
      const app = await setup();
      const response = await request(app).get(path).set('Accept', html);
      expect(response.status).toBe(200);
      expect(response.text).toBe(indexHtml);
      expect(response.headers['content-type']).toContain(html);
      expect(response.headers['cache-control']).toBe('no-cache');
    },
  );

  it('serves index.html requested by name without long caching', async () => {
    const app = await setup();
    const response = await request(app).get('/index.html');
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('serves hashed assets as immutable for a year', async () => {
    const app = await setup();
    const response = await request(app).get('/assets/app-abc123.js');
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('answers 404, not the HTML page, for a missing asset', async () => {
    const app = await setup();
    const response = await request(app).get('/assets/missing.js').set('Accept', html);
    expect(response.status).toBe(404);
    expect(response.text).not.toContain('<title>');
  });

  it('answers 404 for non-HTML requests to unknown paths', async () => {
    const app = await setup();
    const response = await request(app).get('/missing.png').set('Accept', 'image/png');
    expect(response.status).toBe(404);
  });

  it('serves the manifest with its media type', async () => {
    const app = await setup();
    const response = await request(app).get('/manifest.webmanifest');
    expect(response.headers['content-type']).toContain('application/manifest+json');
  });

  it.each(['get', 'post', 'put', 'patch', 'delete'] as const)(
    'answers unknown /api paths with JSON, never the app, for %s',
    async (method) => {
      const app = await setup();
      const response = await request(app)[method]('/api/nope').set('Accept', html).send({});
      expect(response.status).toBe(401);
      expect(response.headers['content-type']).toContain('application/json');
      expect(apiErrorSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
    },
  );

  it('does not serve the app for writes to non-API paths', async () => {
    const app = await setup();
    const response = await request(app).post('/recipes').set('Accept', html).send({});
    expect(response.status).toBe(404);
  });

  it('serves nothing when no web directory is given', async () => {
    const app = await setup(false);
    const response = await request(app).get('/recipes').set('Accept', html);
    expect(response.status).toBe(404);
  });

  it('sends a policy without inline styles or scripts', async () => {
    const app = await setup();
    const policy = String(
      (await request(app).get('/').set('Accept', html)).headers['content-security-policy'],
    );
    expect(policy).not.toContain('unsafe-inline');
    expect(policy).toContain("style-src 'self'");
    expect(policy).not.toContain('upgrade-insecure-requests');
  });
});
