import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { meResponseSchema } from '@grocery-planner/shared';
import { members, users } from '../../src/db/schema';
import { createHousehold } from '../../src/features/households/service';
import { countRows, googleConfig, resetAuthTables, signInWithGoogle } from '../support/auth-flow';
import { installGoogleStandIn, type GoogleIdentity } from '../support/google-stand-in';
import { createTestApp, testAppOrigin } from '../support/test-app';

const { app, database, logs, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  config: googleConfig,
});
const googleStandIn = installGoogleStandIn();

const identity = (overrides: Partial<GoogleIdentity> = {}): GoogleIdentity => ({
  sub: 'google-sub-1',
  email: 'person@example.com',
  emailVerified: true,
  name: 'Pat Person',
  picture: 'https://lh3.googleusercontent.example/photo-1',
  ...overrides,
});

const addMember = async (email: string): Promise<void> => {
  await createHousehold(database, { name: 'Home', email, timeZone: 'Europe/Berlin' });
};

beforeAll(() => resetAuthTables(database));
beforeEach(async () => {
  await resetAuthTables(database);
});
afterEach(() => {
  expect(googleStandIn.unexpectedCalls()).toEqual([]);
});
afterAll(async () => {
  googleStandIn.restore();
  await close();
});

const refusalOf = (location: string): { path: string; error: string | null } => {
  const url = new URL(location, testAppOrigin);
  return { path: url.origin + url.pathname, error: url.searchParams.get('error') };
};

const me = async (agent: ReturnType<typeof request.agent>) => {
  const response = await agent.get('/api/me');
  return { status: response.status, body: response.body as unknown };
};

describe('Google sign-in with a stand-in for Google', () => {
  it('signs in a person whose email was added', async () => {
    await addMember('person@example.com');

    const result = await signInWithGoogle(app, googleStandIn, identity());

    expect(result.callbackStatus).toBe(302);
    expect(result.location).toBe('/');
    expect(result.setCookie.join('\n')).toContain('better-auth.session_token=');
    const profile = await me(result.agent);
    expect(profile.status).toBe(200);
    expect(meResponseSchema.parse(profile.body).user).toMatchObject({
      email: 'person@example.com',
      displayName: 'Pat Person',
    });
    const [member] = await database.select().from(members);
    expect(member?.userId).not.toBeNull();
  });

  it('matches the email whatever its letter case', async () => {
    await addMember('person@example.com');

    const result = await signInWithGoogle(
      app,
      googleStandIn,
      identity({ email: 'Person@EXAMPLE.com' }),
    );

    expect(result.location).toBe('/');
    expect((await me(result.agent)).status).toBe(200);
    const [user] = await database.select().from(users);
    expect(user?.email).toBe('person@example.com');
  });

  it('refuses an email that was not added and stores nothing', async () => {
    await addMember('someone-else@example.com');
    const before = await countRows(database);

    const result = await signInWithGoogle(app, googleStandIn, identity());

    expect(result.callbackStatus).toBe(302);
    expect(refusalOf(result.location)).toEqual({
      path: 'http://localhost:5173/',
      error: 'not_a_member',
    });
    expect(result.setCookie.join('\n')).not.toContain('session_token');
    expect(await countRows(database)).toEqual(before);
    expect((await me(result.agent)).status).toBe(401);
    expect(JSON.stringify(logs)).not.toContain('person@example.com');
  });

  it.each([false, 'false'])(
    'refuses an added email that Google has not verified (%s) and stores nothing',
    async (emailVerified) => {
      await addMember('person@example.com');
      const before = await countRows(database);

      const result = await signInWithGoogle(app, googleStandIn, identity({ emailVerified }));

      expect(refusalOf(result.location).error).toBe('email_not_verified');
      expect(await countRows(database)).toEqual(before);
      expect((await me(result.agent)).status).toBe(401);
    },
  );

  it('refreshes the name and picture, but never the email, at the next sign-in', async () => {
    await addMember('person@example.com');
    await signInWithGoogle(app, googleStandIn, identity());

    const second = await signInWithGoogle(
      app,
      googleStandIn,
      identity({
        name: 'Patricia Person',
        picture: 'https://lh3.googleusercontent.example/photo-2',
        email: 'renamed@example.com',
      }),
    );

    expect(second.location).toBe('/');
    const [user, ...others] = await database.select().from(users);
    expect(others).toEqual([]);
    expect(user).toMatchObject({
      name: 'Patricia Person',
      image: 'https://lh3.googleusercontent.example/photo-2',
      email: 'person@example.com',
    });
    expect(meResponseSchema.parse((await me(second.agent)).body).user.displayName).toBe(
      'Patricia Person',
    );
  });

  it('keeps no Google tokens', async () => {
    await addMember('person@example.com');
    await signInWithGoogle(app, googleStandIn, identity());

    const { rows } = await database.$client.query<Record<string, unknown>>(
      'select access_token, refresh_token, id_token from accounts',
    );
    expect(rows).toEqual([{ access_token: null, refresh_token: null, id_token: null }]);
  });

  it('handles removal and adding again', async () => {
    await addMember('person@example.com');
    const first = await signInWithGoogle(app, googleStandIn, identity());
    expect((await me(first.agent)).status).toBe(200);
    const [original] = await database.select().from(users);

    await database.delete(members).where(eq(members.email, 'person@example.com'));
    const blocked = await me(first.agent);
    expect(blocked.status).toBe(403);
    expect(blocked.body).toMatchObject({ error: { code: 'NOT_A_MEMBER' } });

    const before = await countRows(database);
    const refused = await signInWithGoogle(app, googleStandIn, identity());
    expect(refusalOf(refused.location).error).toBe('not_a_member');
    expect(await countRows(database)).toEqual(before);

    await addMember('person@example.com');
    const again = await signInWithGoogle(app, googleStandIn, identity());
    expect(again.location).toBe('/');
    expect((await me(again.agent)).status).toBe(200);
    expect((await me(first.agent)).status).toBe(200);
    const allUsers = await database.select().from(users);
    expect(allUsers.map((user) => user.id)).toEqual([original?.id]);
    const [member] = await database.select().from(members);
    expect(member?.userId).toBe(original?.id);
  });

  it('refuses a callback whose state does not belong to the browser', async () => {
    await addMember('person@example.com');
    googleStandIn.respondWith(identity());
    const before = await countRows(database);
    const tokenRequestsBefore = googleStandIn.tokenRequests();

    const response = await request(app)
      .get('/api/auth/callback/google')
      .query({ code: 'stand-in-code', state: 'forged' })
      .redirects(0);

    expect(response.status).toBe(302);
    expect(refusalOf(String(response.headers.location)).error).toBeTruthy();
    expect(googleStandIn.tokenRequests()).toBe(tokenRequestsBefore);
    expect(await countRows(database)).toEqual(before);
  });
});
