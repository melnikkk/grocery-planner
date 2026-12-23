import { request as httpRequest, type IncomingMessage } from 'node:http';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
  vi,
} from 'vitest';
import { eq } from 'drizzle-orm';
import { apiErrorSchema, demoUser, type ChangedEvent } from '@grocery-planner/shared';
import { members } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/events/event-bus';
import { startServer, type RunningServer } from '../../src/server';
import { resetAuthTables, signInWithPassword } from '../support/auth-flow';
import { createTestApp } from '../support/test-app';

const events = createEventBus({ maxConnectionsPerUser: 3 });
const { app, database, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl'), events });

let server: RunningServer;
const openStreams: Array<IncomingMessage> = [];

interface OpenStream {
  status: number;
  body: () => string;
  stream: IncomingMessage;
}

const cookieOf = async (email: string): Promise<{ cookie: string; householdId: string }> => {
  const { agent, response } = await signInWithPassword(app, email, demoUser.password);
  const cookie = [response.headers['set-cookie'] ?? []]
    .flat()
    .map((entry) => entry.split(';')[0])
    .join('; ');
  const me = await agent.get('/api/me');
  return { cookie, householdId: String(me.body.household.id) };
};

const openStream = (cookie: string): Promise<OpenStream> =>
  new Promise((resolve, reject) => {
    const request = httpRequest(
      { port: server.port, host: '127.0.0.1', path: '/api/events', headers: { Cookie: cookie } },
      (stream) => {
        let text = '';
        stream.setEncoding('utf8');
        stream.on('data', (chunk: string) => {
          text += chunk;
        });
        stream.on('error', () => undefined);
        openStreams.push(stream);
        resolve({ status: stream.statusCode ?? 0, body: () => text, stream });
      },
    );
    request.on('error', reject);
    request.end();
  });

const changedFrames = (stream: OpenStream): Array<string> =>
  stream
    .body()
    .split('\n\n')
    .filter((frame) => frame.startsWith('event: changed'));

const listEvent: ChangedEvent = { topic: 'list', menuId: '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d' };

const fakeStream = (overrides: Partial<{ writableLength: number; fail: boolean }> = {}) => {
  const written: Array<string> = [];
  const state = { destroyed: false, ended: false };
  return {
    written,
    state,
    stream: {
      write: (chunk: string) => {
        if (overrides.fail === true) {
          throw new Error('broken pipe');
        }
        written.push(chunk);
        return true;
      },
      end: () => {
        state.ended = true;
      },
      destroy: () => {
        state.destroyed = true;
      },
      writableLength: overrides.writableLength ?? 0,
    },
  };
};

let ana: { cookie: string; householdId: string };
let ben: { cookie: string; householdId: string };
let cleo: { cookie: string; householdId: string };

beforeAll(async () => {
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  server = await startServer(app, 0, '127.0.0.1', events.closeAll);
  ana = await cookieOf(demoUser.email);
  ben = await cookieOf('ben@example.com');
  cleo = await cookieOf('cleo@example.com');
});

afterEach(async () => {
  for (const stream of openStreams.splice(0)) {
    stream.destroy();
  }
  await vi.waitFor(() => expect(events.connectionCount()).toBe(0));
});

afterAll(async () => {
  await server.shutdown(1_000);
  await close();
});

describe('GET /api/events', () => {
  it('sends a ping at once with the stream headers', async () => {
    const stream = await openStream(ana.cookie);

    expect(stream.status).toBe(200);
    expect(stream.stream.headers['content-type']).toBe('text/event-stream');
    expect(stream.stream.headers['cache-control']).toBe('no-cache, no-transform');
    expect(stream.stream.headers['x-accel-buffering']).toBe('no');
    await vi.waitFor(() => expect(stream.body()).toContain('event: ping\ndata: {}\n\n'));
  });

  it('reaches every connection of the household and none of another', async () => {
    const anaOne = await openStream(ana.cookie);
    const anaTwo = await openStream(ana.cookie);
    const benOne = await openStream(ben.cookie);
    const cleoOne = await openStream(cleo.cookie);
    await vi.waitFor(() => expect(events.connectionCount()).toBe(4));
    expect(ana.householdId).toBe(ben.householdId);
    expect(ana.householdId).not.toBe(cleo.householdId);

    events.publish(ana.householdId, listEvent);

    const expected = `event: changed\ndata: ${JSON.stringify(listEvent)}`;
    await vi.waitFor(() => {
      expect(changedFrames(anaOne)).toEqual([expected]);
      expect(changedFrames(anaTwo)).toEqual([expected]);
      expect(changedFrames(benOne)).toEqual([expected]);
    });
    events.publish(cleo.householdId, { topic: 'menus' });
    await vi.waitFor(() => expect(changedFrames(cleoOne)).toHaveLength(1));
    expect(changedFrames(anaOne)).toHaveLength(1);
    expect(changedFrames(cleoOne)[0]).not.toContain('menuId');
  });

  it('refuses signed-out users and users without a membership', async () => {
    const signedOut = await openStream('');
    expect(signedOut.status).toBe(401);

    const dan = await cookieOf('dan@example.com');
    await database.delete(members).where(eq(members.email, 'dan@example.com'));

    const removed = await openStream(dan.cookie);

    expect(removed.status).toBe(403);
    expect(events.connectionCount()).toBe(0);
  });

  it('answers 429 to the connection over the limit and accepts again after one closes', async () => {
    const first = await openStream(ana.cookie);
    await openStream(ana.cookie);
    await openStream(ana.cookie);
    const refused = await openStream(ana.cookie);

    expect(refused.status).toBe(429);
    await vi.waitFor(() => expect(refused.body()).toContain('TOO_MANY_CONNECTIONS'));
    expect(apiErrorSchema.parse(JSON.parse(refused.body())).error.code).toBe(
      'TOO_MANY_CONNECTIONS',
    );
    expect(events.connectionCount()).toBe(3);

    first.stream.destroy();
    await vi.waitFor(() => expect(events.connectionCount()).toBe(2));
    expect((await openStream(ana.cookie)).status).toBe(200);
    await vi.waitFor(() => expect(events.connectionCount()).toBe(3));
  });

  it('removes a connection the client closed', async () => {
    const stream = await openStream(ben.cookie);
    await vi.waitFor(() => expect(events.connectionCount()).toBe(1));

    stream.stream.destroy();

    await vi.waitFor(() => expect(events.connectionCount()).toBe(0));
  });

  it('closes the streams of a user on demand and leaves others open', async () => {
    const anaStream = await openStream(ana.cookie);
    const benStream = await openStream(ben.cookie);
    await vi.waitFor(() => expect(events.connectionCount()).toBe(2));
    const me = await signInWithPassword(app, demoUser.email, demoUser.password);
    const { rows } = await database.$client.query<{ id: string }>(
      'select id from users where email = $1',
      [demoUser.email],
    );
    expect(me.response.status).toBe(200);

    events.closeUser(rows[0]?.id ?? '');

    await vi.waitFor(() => expect(anaStream.stream.complete).toBe(true));
    expect(events.connectionCount()).toBe(1);
    expect(benStream.stream.complete).toBe(false);
  });

  it('closes the streams of a session on sign-out', async () => {
    const { agent, response } = await signInWithPassword(app, 'ben@example.com', demoUser.password);
    const cookie = [response.headers['set-cookie'] ?? []]
      .flat()
      .map((entry) => entry.split(';')[0])
      .join('; ');
    const signedOutStream = await openStream(cookie);
    const otherSession = await openStream(ben.cookie);
    await vi.waitFor(() => expect(events.connectionCount()).toBe(2));

    const result = await agent
      .post('/api/auth/sign-out')
      .set({ 'Content-Type': 'application/json', Origin: 'http://localhost:5173' })
      .send({});

    expect(result.status).toBe(200);
    await vi.waitFor(() => expect(signedOutStream.stream.complete).toBe(true));
    expect(otherSession.stream.complete).toBe(false);
    expect(events.connectionCount()).toBe(1);
  });
});

describe('event bus', () => {
  const owner = { userId: 'u1', householdId: 'h1', sessionId: 's1' };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('pings every interval on one timer and stops it with the last connection', () => {
    const bus = createEventBus({ pingIntervalMs: 1_000 });
    const one = fakeStream();
    const two = fakeStream();
    const disconnectOne = bus.connect(owner, one.stream, () => undefined);
    bus.connect({ ...owner, userId: 'u2' }, two.stream, () => undefined);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(2_000);

    expect(one.written).toHaveLength(3);
    expect(two.written).toHaveLength(3);
    disconnectOne?.();
    bus.closeAll();
    expect(vi.getTimerCount()).toBe(0);
    expect(bus.connectionCount()).toBe(0);
  });

  it('drops a connection with a write error or a full buffer without affecting others', () => {
    const bus = createEventBus({ maxBufferedBytes: 100 });
    const healthy = fakeStream();
    const broken = fakeStream({ fail: true });
    const slow = fakeStream({ writableLength: 1_000 });
    bus.connect({ ...owner, userId: 'a' }, healthy.stream, () => undefined);
    bus.connect({ ...owner, userId: 'b' }, broken.stream, () => undefined);
    bus.connect({ ...owner, userId: 'c' }, slow.stream, () => undefined);

    expect(() => {
      bus.publish('h1', { topic: 'stores' });
    }).not.toThrow();

    expect(bus.connectionCount()).toBe(1);
    expect(broken.state.destroyed).toBe(true);
    expect(slow.state.destroyed).toBe(true);
    expect(healthy.written.at(-1)).toContain('"topic":"stores"');
  });
});

describe('shutdown', () => {
  it('closes open streams and finishes at once', async () => {
    const shutdownEvents = createEventBus();
    const test = createTestApp({
      databaseUrl: inject('testDatabaseUrl'),
      events: shutdownEvents,
    });
    const running = await startServer(test.app, 0, '127.0.0.1', shutdownEvents.closeAll);
    const signedIn = await signInWithPassword(test.app, demoUser.email, demoUser.password);
    const cookie = [signedIn.response.headers['set-cookie'] ?? []]
      .flat()
      .map((entry) => entry.split(';')[0])
      .join('; ');
    const streams = await Promise.all(
      [1, 2].map(
        () =>
          new Promise<IncomingMessage>((resolve) => {
            httpRequest(
              {
                port: running.port,
                host: '127.0.0.1',
                path: '/api/events',
                headers: { Cookie: cookie },
              },
              (stream) => {
                stream.resume();
                resolve(stream);
              },
            ).end();
          }),
      ),
    );
    await vi.waitFor(() => expect(shutdownEvents.connectionCount()).toBe(2));

    const startedAt = performance.now();
    const result = await running.shutdown(5_000);

    expect(result.forced).toBe(false);
    expect(performance.now() - startedAt).toBeLessThan(2_000);
    expect(shutdownEvents.connectionCount()).toBe(0);
    streams.forEach((stream) => {
      stream.destroy();
    });
    await test.close();
  });
});
