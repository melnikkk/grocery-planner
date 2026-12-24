import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { clientAddressOf } from '../rate-limit';
import { inSequence } from '../../in-sequence';
import {
  createTestApp,
  testAppOrigin,
  unreachableDatabaseUrl,
} from '../../../../test/support/test-app';

const requestFrom = (peer: string, forwarded?: string | Array<string>) => ({
  socket: { remoteAddress: peer },
  headers: forwarded === undefined ? {} : { 'x-forwarded-for': forwarded },
});

describe('clientAddressOf', () => {
  it('ignores the forwarded header when no proxy is trusted', () => {
    expect(clientAddressOf(requestFrom('172.30.0.1', '203.0.113.7'), undefined)).toBe('172.30.0.1');
  });

  it('uses the forwarded address when the connection comes from the trusted proxy', () => {
    expect(clientAddressOf(requestFrom('172.30.0.1', '203.0.113.7'), '172.30.0.1')).toBe(
      '203.0.113.7',
    );
    expect(clientAddressOf(requestFrom('::ffff:172.30.0.1', '203.0.113.7'), '172.30.0.1')).toBe(
      '203.0.113.7',
    );
  });

  it('ignores a forged header from any other sender', () => {
    expect(clientAddressOf(requestFrom('172.30.0.9', '203.0.113.7'), '172.30.0.1')).toBe(
      '172.30.0.9',
    );
  });

  it('takes the last value the trusted proxy appended, never one the client supplied', () => {
    expect(
      clientAddressOf(requestFrom('172.30.0.1', '198.51.100.1, 203.0.113.7'), '172.30.0.1'),
    ).toBe('203.0.113.7');
    expect(
      clientAddressOf(requestFrom('172.30.0.1', ['198.51.100.1', '203.0.113.7']), '172.30.0.1'),
    ).toBe('203.0.113.7');
  });

  it('falls back to the connection address when the header is missing or not an address', () => {
    expect(clientAddressOf(requestFrom('172.30.0.1'), '172.30.0.1')).toBe('172.30.0.1');
    expect(clientAddressOf(requestFrom('172.30.0.1', 'not-an-address'), '172.30.0.1')).toBe(
      '172.30.0.1',
    );
  });
});

const attempt = (app: Parameters<typeof request>[0], forwarded: string) =>
  request(app)
    .post('/api/auth/sign-in/email')
    .set({ Origin: testAppOrigin, 'X-Forwarded-For': forwarded })
    .send({ email: 'someone@example.com', password: 'wrong' });

const attemptsLimited = async (
  app: Parameters<typeof request>[0],
  clients: ReadonlyArray<string>,
): Promise<Array<boolean>> => {
  const limited: Array<boolean> = [];
  await inSequence(clients, async (client) => {
    limited.push((await attempt(app, client)).status === 429);
  });
  return limited;
};

describe('sign-in limit with a trusted proxy', () => {
  const open: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await Promise.all(open.splice(0).map((close) => close()));
  });

  const setup = async (trustedProxy: string | undefined) => {
    const testApp = createTestApp({
      databaseUrl: await unreachableDatabaseUrl(),
      config: { TRUSTED_PROXY_ADDRESS: trustedProxy },
      rateLimits: {
        signIn: { limit: 2, windowMs: 60_000 },
        write: { limit: 1_000, windowMs: 60_000 },
      },
    });
    open.push(testApp.close);
    return testApp.app;
  };

  it('counts each forwarded client separately when the sender is trusted', async () => {
    const app = await setup('127.0.0.1');
    const limited = await attemptsLimited(app, [
      '203.0.113.1',
      '203.0.113.1',
      '203.0.113.1',
      '203.0.113.2',
    ]);
    expect(limited).toEqual([false, false, true, false]);
  });

  it('counts one client by default, whatever the header says', async () => {
    const app = await setup(undefined);
    const limited = await attemptsLimited(app, ['203.0.113.1', '203.0.113.2', '203.0.113.3']);
    expect(limited).toEqual([false, false, true]);
  });

  it('does not let an untrusted sender spread attempts with a forged header', async () => {
    const app = await setup('172.30.0.1');
    const limited = await attemptsLimited(app, ['203.0.113.1', '203.0.113.2', '203.0.113.3']);
    expect(limited).toEqual([false, false, true]);
  });
});
