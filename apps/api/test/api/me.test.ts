import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { apiErrorSchema, demoUser, meResponseSchema } from '@grocery-planner/shared';
import { members } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { resetAuthTables, signInWithPassword } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const { app, database, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });

beforeAll(async () => {
  await resetAuthTables(database);
  await seedDevelopmentData(database);
});
afterAll(close);

describe('GET /api/me', () => {
  it('answers 401 when signed out, also with a cookie that is not a session', async () => {
    const plain = await request(app).get('/api/me');
    expect(plain.status).toBe(401);
    expect(apiErrorSchema.parse(plain.body).error.code).toBe('UNAUTHENTICATED');
    const forged = await request(app)
      .get('/api/me')
      .set('Cookie', 'better-auth.session_token=abc.def');
    expect(forged.status).toBe(401);
  });

  it('answers 200 with the user, the household and its members when signed in', async () => {
    const { agent, response } = await signInWithPassword(app, demoUser.email, demoUser.password);
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain('"token"');

    const me = await agent.get('/api/me');

    expect(me.status).toBe(200);
    const body = meResponseSchema.parse(me.body);
    expect(body.user).toMatchObject({ email: demoUser.email, displayName: 'Ana Alder' });
    expect(body.household).toMatchObject({ name: 'Alder household', timeZone: 'Europe/Berlin' });
    expect(body.members.map((member) => member.email)).toEqual([demoUser.email, 'ben@example.com']);
  });

  it('answers 403 NOT_A_MEMBER at once after the membership is deleted, with the same session', async () => {
    const { agent } = await signInWithPassword(app, 'ben@example.com', demoUser.password);
    expect((await agent.get('/api/me')).status).toBe(200);

    await database.delete(members).where(eq(members.email, 'ben@example.com'));

    const me = await agent.get('/api/me');
    expect(me.status).toBe(403);
    expect(apiErrorSchema.parse(me.body).error.code).toBe('NOT_A_MEMBER');
  });

  it('shows the email for a member who has not signed in yet', async () => {
    await database.insert(members).values({
      householdId:
        (await database.select().from(members).where(eq(members.email, demoUser.email)))[0]
          ?.householdId ?? '',
      email: 'new-member@example.com',
    });
    const { agent } = await signInWithPassword(app, demoUser.email, demoUser.password);

    const body = meResponseSchema.parse((await agent.get('/api/me')).body);

    expect(body.members.find((member) => member.email === 'new-member@example.com')).toMatchObject({
      displayName: 'new-member@example.com',
    });
  });

  it('signs out for good', async () => {
    const { agent } = await signInWithPassword(app, 'cleo@example.com', demoUser.password);
    expect((await agent.get('/api/me')).status).toBe(200);

    const out = await agent
      .post('/api/auth/sign-out')
      .set({ 'Content-Type': 'application/json', Origin: 'http://localhost:5173' })
      .send({});
    expect(out.status).toBe(200);

    expect((await agent.get('/api/me')).status).toBe(401);
  });
});
