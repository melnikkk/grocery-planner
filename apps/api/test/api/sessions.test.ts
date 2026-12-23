import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { demoUser } from '@grocery-planner/shared';
import { sessionLifetimeSeconds } from '../../src/auth/auth';
import { sessions } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { resetAuthTables } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const databaseUrl = inject('testDatabaseUrl');
const httpsOrigin = 'https://groceries.example.net';
const day = 24 * 60 * 60 * 1_000;

const http = createTestApp({ databaseUrl });
const https = createTestApp({ databaseUrl, config: { APP_ORIGIN: httpsOrigin } });

const signIn = async (
  { app }: Pick<ReturnType<typeof createTestApp>, 'app'>,
  origin: string,
  agent: ReturnType<typeof request.agent> = request.agent(app),
) => {
  const response = await agent
    .post('/api/auth/sign-in/email')
    .set({ 'Content-Type': 'application/json', Origin: origin })
    .send({ email: demoUser.email, password: demoUser.password });
  const cookies = [response.headers['set-cookie'] ?? []].flat();
  return { agent, response, cookies };
};

beforeAll(async () => {
  await resetAuthTables(http.database);
  await seedDevelopmentData(http.database);
});
afterAll(async () => {
  await Promise.all([http.close(), https.close()]);
});

describe('session cookie', () => {
  it('is HTTP-only, same-site and lasts 90 days, without Secure on an http origin', async () => {
    const { cookies } = await signIn(http, 'http://localhost:5173');

    expect(cookies).toHaveLength(1);
    const [cookie = ''] = cookies;
    expect(cookie).toMatch(/^better-auth\.session_token=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain(`Max-Age=${sessionLifetimeSeconds}`);
    expect(sessionLifetimeSeconds).toBe(90 * 24 * 60 * 60);
    expect(cookie).not.toContain('Secure');
    expect(cookie).not.toContain('Domain');
  });

  it('is also Secure and prefixed on an https origin', async () => {
    const { cookies } = await signIn(https, httpsOrigin);

    const [cookie = ''] = cookies;
    expect(cookie).toMatch(/^__Secure-better-auth\.session_token=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain(`Max-Age=${sessionLifetimeSeconds}`);
  });

  it('is not cached in a second cookie', async () => {
    const { cookies } = await signIn(http, 'http://localhost:5173');
    expect(cookies.join('\n')).not.toContain('session_data');
  });

  it('survives a server restart, because sessions live in the database', async () => {
    const first = createTestApp({ databaseUrl });
    const { agent, cookies } = await signIn(first, 'http://localhost:5173');
    const cookieHeader = (cookies[0] ?? '').split(';')[0] ?? '';
    expect(cookieHeader).toMatch(/^better-auth\.session_token=/);
    expect((await agent.get('/api/me')).status).toBe(200);
    await first.close();

    const restarted = createTestApp({ databaseUrl });
    try {
      const response = await request(restarted.app).get('/api/me').set('Cookie', cookieHeader);
      expect(response.status).toBe(200);
    } finally {
      await restarted.close();
    }
  });
});

const expiryOf = async (cookies: ReadonlyArray<string>): Promise<Date> => {
  const token = decodeURIComponent((cookies[0] ?? '').split('=')[1]?.split('.')[0] ?? '');
  const [row] = await http.database.select().from(sessions).where(eq(sessions.token, token));
  if (row === undefined) {
    throw new Error('Session row not found');
  }
  return row.expiresAt;
};

const setExpiry = async (cookies: ReadonlyArray<string>, expiresAt: Date): Promise<void> => {
  const token = decodeURIComponent((cookies[0] ?? '').split('=')[1]?.split('.')[0] ?? '');
  await http.database.update(sessions).set({ expiresAt }).where(eq(sessions.token, token));
};

describe('session lifetime', () => {
  it('is extended after a day of use, and not before', async () => {
    const { agent, cookies } = await signIn(http, 'http://localhost:5173');
    const fresh = await expiryOf(cookies);
    expect(fresh.getTime() - Date.now()).toBeGreaterThan(89 * day);

    const usedTwelveHoursAgo = new Date(Date.now() + 90 * day - day / 2);
    await setExpiry(cookies, usedTwelveHoursAgo);
    expect((await agent.get('/api/me')).status).toBe(200);
    expect((await expiryOf(cookies)).getTime()).toBe(usedTwelveHoursAgo.getTime());

    const usedTwoDaysAgo = new Date(Date.now() + 88 * day);
    await setExpiry(cookies, usedTwoDaysAgo);
    const refreshed = await agent.get('/api/me');
    expect(refreshed.status).toBe(200);
    expect((await expiryOf(cookies)).getTime() - Date.now()).toBeGreaterThan(89.9 * day);
    expect([refreshed.headers['set-cookie'] ?? []].flat().join('\n')).toContain(
      `Max-Age=${sessionLifetimeSeconds}`,
    );
  });

  it('ends when it has expired', async () => {
    const { agent, cookies } = await signIn(http, 'http://localhost:5173');
    await setExpiry(cookies, new Date(Date.now() - 1_000));
    expect((await agent.get('/api/me')).status).toBe(401);
  });
});
