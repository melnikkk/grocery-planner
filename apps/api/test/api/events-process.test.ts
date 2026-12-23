import { spawn } from 'node:child_process';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { demoUser } from '@grocery-planner/shared';
import { seedDevelopmentData } from '../../src/db/seed';
import { resetAuthTables } from '../support/auth-flow';
import { createTestApp, parseLogLine, testAppOrigin, testAuthSecret } from '../support/test-app';

const { database, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });

beforeAll(async () => {
  await resetAuthTables(database);
  await seedDevelopmentData(database);
});
afterAll(close);

it('closes open live streams on SIGTERM and exits 0 well inside the time limit', async () => {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'development',
      PORT: '0',
      APP_ORIGIN: testAppOrigin,
      BETTER_AUTH_SECRET: testAuthSecret,
      AUTH_MODE: 'test',
      DATABASE_URL: inject('testDatabaseUrl'),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const exit = new Promise<number | null>((resolve) => child.once('exit', resolve));
    const port = await new Promise<number>((resolve) => {
      createInterface({ input: child.stdout }).on('line', (line) => {
        const entry = parseLogLine(line);
        if (entry.msg === 'listening' && typeof entry.port === 'number') {
          resolve(entry.port);
        }
      });
    });
    const signIn = await fetch(`http://127.0.0.1:${port}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: testAppOrigin },
      body: JSON.stringify({ email: demoUser.email, password: demoUser.password }),
    });
    const cookie = signIn.headers
      .getSetCookie()
      .map((entry) => entry.split(';')[0])
      .join('; ');
    const open = await new Promise<number>((resolve) => {
      httpRequest(
        { port, host: '127.0.0.1', path: '/api/events', headers: { Cookie: cookie } },
        (stream) => {
          stream.resume();
          stream.on('error', () => undefined);
          resolve(stream.statusCode ?? 0);
        },
      ).end();
    });
    expect(open).toBe(200);

    const startedAt = performance.now();
    child.kill('SIGTERM');

    expect(await exit).toBe(0);
    expect(performance.now() - startedAt).toBeLessThan(5_000);
  } finally {
    child.kill('SIGKILL');
  }
});
