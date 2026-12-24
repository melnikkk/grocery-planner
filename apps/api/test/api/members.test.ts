import { eq } from 'drizzle-orm';
import type request from 'supertest';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  apiErrorSchema,
  demoUser,
  memberSchema,
  meResponseSchema,
  type MeResponse,
} from '@grocery-planner/shared';
import { members, sessions, users } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import {
  googleConfig,
  resetAuthTables,
  signInWithGoogle,
  signInWithPassword,
} from '../support/auth-flow';
import { installGoogleStandIn } from '../support/google-stand-in';
import { createTestApp } from '../support/test-app';

type Agent = ReturnType<typeof request.agent>;

const events = createEventBus();
const { app, database, logs, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  config: googleConfig,
  events,
});
const googleStandIn = installGoogleStandIn();

const benEmail = 'ben@example.com';
const cleoEmail = 'cleo@example.com';
const unknownId = '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f';

const signIn = async (email: string): Promise<Agent> => {
  const { agent, response } = await signInWithPassword(app, email, demoUser.password);
  expect(response.status).toBe(200);
  return agent;
};

const loadMe = async (agent: Agent): Promise<MeResponse> =>
  meResponseSchema.parse((await agent.get('/api/me')).body);

const memberIdOf = async (email: string): Promise<string> => {
  const [member] = await database.select().from(members).where(eq(members.email, email));
  return member?.id ?? '';
};

const add = (agent: Agent, body: Record<string, unknown>) => agent.post('/api/members').send(body);

const remove = (agent: Agent, id: string) =>
  agent.delete(`/api/members/${id}`).set('Content-Type', 'application/json').send();

const codeOf = (response: { body: unknown }): string =>
  apiErrorSchema.parse(response.body).error.code;

const watchEvents = async (email: string) => {
  const me = await loadMe(await signIn(email));
  const frames: Array<string> = [];
  const state = { ended: false };
  events.connect(
    { userId: me.user.id, householdId: me.household.id, sessionId: 'watched' },
    {
      write: (frame) => {
        frames.push(frame);
        return true;
      },
      end: () => {
        state.ended = true;
      },
      destroy: () => undefined,
      writableLength: 0,
    },
  );
  return { frames, state };
};

const householdChanged = 'event: changed\ndata: {"topic":"household"}\n\n';

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
});
afterAll(async () => {
  events.closeAll();
  googleStandIn.restore();
  await close();
});

describe('POST /api/members', () => {
  it('lists the added person at once, by their trimmed lower-case email', async () => {
    const ana = await signIn(demoUser.email);

    const response = await add(ana, { email: ' New.Person@Example.COM ' });

    expect(response.status).toBe(201);
    const member = memberSchema.parse(response.body);
    expect(member).toMatchObject({
      email: 'new.person@example.com',
      displayName: 'new.person@example.com',
    });
    expect((await loadMe(ana)).members).toContainEqual(member);
    expect(JSON.stringify(logs)).not.toContain('new.person@example.com');
  });

  it('lets the added person sign in with Google, see the same household and get their Google name', async () => {
    const ana = await signIn(demoUser.email);
    await add(ana, { email: 'new.person@example.com' });

    const { agent } = await signInWithGoogle(app, googleStandIn, {
      sub: 'google-new-person',
      email: 'new.person@example.com',
      emailVerified: true,
      name: 'New Person',
    });

    const theirs = await loadMe(agent);
    const anas = await loadMe(ana);
    expect(theirs.household).toEqual(anas.household);
    expect(theirs.members).toEqual(anas.members);
    expect(anas.members.at(-1)?.displayName).toBe('New Person');
  });

  it.each([{}, { email: '' }, { email: 'not-an-email' }, { email: 7 }])(
    'rejects the invalid body %j',
    async (body) => {
      const response = await add(await signIn(demoUser.email), body);

      expect(response.status).toBe(400);
      expect(codeOf(response)).toBe('VALIDATION_ERROR');
    },
  );

  it.each([
    ['the same household', 'BEN@example.com'],
    ['another household', cleoEmail],
  ])('refuses an email already used in %s', async (_name, email) => {
    const ana = await signIn(demoUser.email);

    const response = await add(ana, { email });

    expect(response.status).toBe(409);
    expect(codeOf(response)).toBe('EMAIL_ALREADY_USED');
    expect((await loadMe(ana)).members).toHaveLength(2);
  });

  it('ignores a household chosen in the request', async () => {
    const ana = await signIn(demoUser.email);
    const cleo = await signIn(cleoEmail);
    const { household } = await loadMe(cleo);

    await add(ana, { email: 'new.person@example.com', householdId: household.id });

    expect((await loadMe(cleo)).members).toHaveLength(2);
    expect((await loadMe(ana)).members).toHaveLength(3);
  });

  it('tells only the same household that it changed', async () => {
    const ben = await watchEvents(benEmail);
    const cleo = await watchEvents(cleoEmail);

    await add(await signIn(demoUser.email), { email: 'new.person@example.com' });

    expect(ben.frames).toEqual([householdChanged]);
    expect(cleo.frames).toEqual([]);
  });
});

describe('DELETE /api/members/:id', () => {
  it('ends the access of the removed person at once', async () => {
    const ana = await signIn(demoUser.email);
    const ben = await signIn(benEmail);
    const benUser = (await loadMe(ben)).user;

    const response = await remove(ana, await memberIdOf(benEmail));

    expect(response.status).toBe(204);
    expect((await loadMe(ana)).members.map((member) => member.email)).toEqual([demoUser.email]);
    expect((await ben.get('/api/me')).status).toBe(401);
    expect((await add(ben, { email: 'x@example.com' })).status).toBe(401);
    expect(await database.select().from(sessions).where(eq(sessions.userId, benUser.id))).toEqual(
      [],
    );
    const again = await signInWithPassword(app, benEmail, demoUser.password);
    expect(again.response.status).toBe(403);
  });

  it('closes the live connections of the removed person and tells the others', async () => {
    const ana = await watchEvents(demoUser.email);
    const ben = await watchEvents(benEmail);

    await remove(await signIn(demoUser.email), await memberIdOf(benEmail));

    expect(ben.state.ended).toBe(true);
    expect(ben.frames).toEqual([]);
    expect(ana.state.ended).toBe(false);
    expect(ana.frames).toEqual([householdChanged]);
  });

  it('gives access back to a removed person who is added again', async () => {
    const ana = await signIn(demoUser.email);
    await remove(ana, await memberIdOf(benEmail));

    expect((await add(ana, { email: benEmail })).status).toBe(201);

    const ben = await signIn(benEmail);
    expect((await loadMe(ben)).household).toEqual((await loadMe(ana)).household);
  });

  it('removes someone who has never signed in', async () => {
    const ana = await signIn(demoUser.email);
    await add(ana, { email: 'new.person@example.com' });

    expect((await remove(ana, await memberIdOf('new.person@example.com'))).status).toBe(204);

    expect((await loadMe(ana)).members).toHaveLength(2);
  });

  it('lets a member remove themselves while someone else remains', async () => {
    const ana = await signIn(demoUser.email);

    expect((await remove(ana, await memberIdOf(demoUser.email))).status).toBe(204);

    expect((await ana.get('/api/me')).status).toBe(401);
    expect((await loadMe(await signIn(benEmail))).members).toHaveLength(1);
  });

  it('answers 404 for a member of another household and for an unknown member', async () => {
    const ana = await signIn(demoUser.email);

    const foreign = await remove(ana, await memberIdOf(cleoEmail));
    const unknown = await remove(ana, unknownId);

    expect([foreign.status, unknown.status]).toEqual([404, 404]);
    expect((await loadMe(await signIn(cleoEmail))).members).toHaveLength(2);
  });

  it('answers 400 for an ID that is not a UUID', async () => {
    expect((await remove(await signIn(demoUser.email), 'nope')).status).toBe(400);
  });

  it('refuses to remove the last member', async () => {
    const ana = await signIn(demoUser.email);
    await remove(ana, await memberIdOf(benEmail));

    const response = await remove(ana, await memberIdOf(demoUser.email));

    expect(response.status).toBe(409);
    expect(codeOf(response)).toBe('LAST_MEMBER');
    expect((await loadMe(ana)).members).toHaveLength(1);
  });

  it('keeps one member when two are removed at the same time', async () => {
    const ana = await signIn(demoUser.email);
    const ben = await signIn(benEmail);
    const [anaId, benId] = await Promise.all([memberIdOf(demoUser.email), memberIdOf(benEmail)]);

    const responses = await Promise.all([remove(ana, benId), remove(ben, anaId)]);

    expect(responses.filter((response) => response.status === 204)).toHaveLength(1);
    const { household } = await loadMe(await signIn(cleoEmail));
    const remaining = await database.select().from(members);
    expect(remaining.filter((member) => member.householdId !== household.id)).toHaveLength(1);
    expect(await database.select().from(users)).toHaveLength(4);
  });
});
