import { fileURLToPath } from 'node:url';
import { spawn, type ChildProcess } from 'node:child_process';
import { connect, type Socket } from 'node:net';
import { once } from 'node:events';
import { networkInterfaces } from 'node:os';
import { createInterface } from 'node:readline';
import { afterEach, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '@grocery-planner/shared';
import { startServer } from '../server';
import {
  createTestApp,
  parseLogLine,
  testAppOrigin,
  testAuthSecret,
  unreachableDatabaseUrl,
  type LogLine,
} from '../../../../test/support/test-app';

const apiDirectory = fileURLToPath(new URL('../../../..', import.meta.url));
const cleanups: Array<() => void | Promise<void>> = [];

afterEach(async () => {
  await Promise.all(
    cleanups.splice(0).map(async (cleanup) => {
      await cleanup();
    }),
  );
});

const openSocket = async (port: number): Promise<Socket> => {
  const socket = connect(port, '127.0.0.1');
  cleanups.push(() => void socket.destroy());
  await once(socket, 'connect');
  return socket;
};

const startRequestAwaitingBody = async (port: number): Promise<Socket> => {
  const socket = await openSocket(port);
  socket.write(
    'POST /api/items HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 7\r\nExpect: 100-continue\r\n\r\n',
  );
  const [interim] = await once(socket, 'data');
  expect(String(interim)).toContain('100 Continue');
  return socket;
};

const readResponse = async (socket: Socket): Promise<string> => {
  const chunks: Array<Buffer> = [];
  for await (const chunk of socket) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString();
};

const connectionRefused = async (port: number): Promise<boolean> => {
  const socket = connect(port, '127.0.0.1');
  const [error] = await Promise.race([
    once(socket, 'error'),
    once(socket, 'connect').then(() => [undefined]),
  ]);
  socket.destroy();
  return error instanceof Error && 'code' in error && error.code === 'ECONNREFUSED';
};

describe('startServer', () => {
  it('stops waiting after the time limit and closes stuck connections', async () => {
    const handlerEntered = Promise.withResolvers<void>();
    const { app, close } = createTestApp({
      databaseUrl: await unreachableDatabaseUrl(),
      routes: {
        mountPublic: (api) => {
          api.get('/hang', () => {
            handlerEntered.resolve();
          });
        },
      },
    });
    cleanups.push(close);
    const server = await startServer(app, 0);
    const stuck = await openSocket(server.port);
    stuck.write('GET /api/hang HTTP/1.1\r\nHost: localhost\r\n\r\n');
    await handlerEntered.promise;
    const startedAt = performance.now();
    const outcome = await server.shutdown(200);
    expect(outcome).toEqual({ forced: true });
    expect(performance.now() - startedAt).toBeLessThan(2_000);
    expect(await connectionRefused(server.port)).toBe(true);
  });
});

interface ChildServer {
  child: ChildProcess;
  port: number;
  logs: Array<LogLine>;
  waitForLog: (message: string) => Promise<void>;
  exit: Promise<number | null>;
}

const childEnvironment = {
  NODE_ENV: 'development',
  PORT: '0',
  APP_ORIGIN: testAppOrigin,
  BETTER_AUTH_SECRET: testAuthSecret,
  AUTH_MODE: 'test',
};

const startChildServer = async (extraEnv: Record<string, string> = {}): Promise<ChildServer> => {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: apiDirectory,
    env: {
      PATH: process.env.PATH,
      ...childEnvironment,
      ...extraEnv,
      DATABASE_URL: await unreachableDatabaseUrl(),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  cleanups.push(() => void child.kill('SIGKILL'));
  const logs: Array<LogLine> = [];
  const waiters: Array<{ message: string; resolve: () => void }> = [];
  createInterface({ input: child.stdout }).on('line', (line) => {
    const entry = parseLogLine(line);
    logs.push(entry);
    for (const waiter of waiters.filter((candidate) => candidate.message === entry.msg)) {
      waiter.resolve();
    }
  });
  const waitForLog = (message: string): Promise<void> =>
    logs.some((entry) => entry.msg === message)
      ? Promise.resolve()
      : new Promise((resolve) => waiters.push({ message, resolve }));
  const exit = new Promise<number | null>((resolve) => child.once('exit', (code) => resolve(code)));
  await waitForLog('listening');
  const port = logs.find((entry) => entry.msg === 'listening')?.port;
  if (typeof port !== 'number') {
    throw new Error('Server did not report its port');
  }
  return { child, port, logs, waitForLog, exit };
};

describe('the server process', () => {
  it('lets a running request finish on SIGTERM, refuses new connections, and exits 0', async () => {
    const server = await startChildServer();
    const slow = await startRequestAwaitingBody(server.port);
    const response = readResponse(slow);

    server.child.kill('SIGTERM');
    await server.waitForLog('shutting down');
    await expect.poll(() => connectionRefused(server.port)).toBe(true);

    slow.write('{"a":1}');
    const raw = await response;
    expect(raw).toMatch(/^HTTP\/1.1 401/);
    expect(
      apiErrorSchema.parse(JSON.parse(raw.slice(raw.indexOf('\r\n\r\n') + 4))).error.code,
    ).toBe('UNAUTHENTICATED');
    expect(await server.exit).toBe(0);
    expect(server.logs.map((entry) => entry.msg)).toContain('shutdown complete');
  });

  it('exits 1 with the missing variable named and no other values', async () => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
      cwd: apiDirectory,
      env: { PATH: process.env.PATH, ...childEnvironment, PORT: '4321' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    cleanups.push(() => void child.kill('SIGKILL'));
    const output: Array<Buffer> = [];
    child.stdout.on('data', (chunk: Buffer) => output.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => output.push(chunk));
    const [code] = await once(child, 'exit');
    const text = Buffer.concat(output).toString();
    expect(code).toBe(1);
    expect(text).toContain('DATABASE_URL (missing)');
    expect(text).not.toContain('4321');
  });

  it('refuses to start with NODE_ENV=production and AUTH_MODE=test, naming only the problem', async () => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
      cwd: apiDirectory,
      env: {
        PATH: process.env.PATH,
        ...childEnvironment,
        NODE_ENV: 'production',
        PORT: '4322',
        DATABASE_URL: await unreachableDatabaseUrl(),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    cleanups.push(() => void child.kill('SIGKILL'));
    const output: Array<Buffer> = [];
    child.stdout.on('data', (chunk: Buffer) => output.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => output.push(chunk));
    const [code] = await once(child, 'exit');
    const text = Buffer.concat(output).toString();
    expect(code).toBe(1);
    expect(text).toContain('AUTH_MODE (test mode is not allowed in production)');
    expect(text).not.toContain('listening');
    expect(text).not.toContain(testAuthSecret);
  });
});

const externalAddress = Object.values(networkInterfaces())
  .flat()
  .find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address;

const acceptsConnections = async (host: string, port: number): Promise<boolean> => {
  const socket = connect(port, host);
  const outcome = await Promise.race([
    once(socket, 'error').then(() => false),
    once(socket, 'connect').then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1_500)),
  ]);
  socket.destroy();
  return outcome;
};

describe.skipIf(externalAddress === undefined)('which addresses the server listens on', () => {
  it('listens on this machine only in test mode, where demo sign-in exists', async () => {
    const server = await startChildServer();
    expect(await acceptsConnections('127.0.0.1', server.port)).toBe(true);
    expect(await acceptsConnections(externalAddress ?? '', server.port)).toBe(false);
  });

  it('listens on all addresses in google mode', async () => {
    const server = await startChildServer({
      AUTH_MODE: 'google',
      GOOGLE_CLIENT_ID: 'id',
      GOOGLE_CLIENT_SECRET: 'secret',
    });
    expect(await acceptsConnections(externalAddress ?? '', server.port)).toBe(true);
  });
});
