import { spawn, spawnSync } from 'node:child_process';
import { openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const port = 3101;
const origin = `http://127.0.0.1:${port}`;
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const bundledDatabaseUrl =
  'postgres://grocery_planner:grocery_planner@127.0.0.1:5433/grocery_planner_e2e';
const usesBundledDatabase = process.env.E2E_DATABASE_URL === undefined;
const databaseUrl = process.env.E2E_DATABASE_URL ?? bundledDatabaseUrl;
const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));

if (!/^[a-z0-9_]+_e2e$/.test(databaseName)) {
  console.error(`Refusing to run: the database "${databaseName}" does not end in _e2e.`);
  process.exit(1);
}

const run = (command, args, env = {}) => {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

const recreateDatabase = async () => {
  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.href, connectionTimeoutMillis: 5_000 });
  await admin.connect();
  try {
    const name = admin.escapeIdentifier(databaseName);
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.query(`create database ${name}`);
  } finally {
    await admin.end();
  }
};

const isHealthy = async () => {
  try {
    return (await fetch(`${origin}/api/health`)).ok;
  } catch {
    return false;
  }
};

const waitUntilHealthy = async (server, deadline = Date.now() + 30_000) => {
  if (server.exitCode !== null) {
    throw new Error('The server exited before it became healthy');
  }
  if (await isHealthy()) {
    return;
  }
  if (Date.now() > deadline) {
    throw new Error('The server did not become healthy within 30 seconds');
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
  await waitUntilHealthy(server, deadline);
};

const stopServer = async (server) => {
  if (server.exitCode !== null || server.signalCode !== null) {
    return;
  }
  const exited = new Promise((resolve) => server.once('exit', resolve));
  server.kill('SIGTERM');
  await exited;
};

if (usesBundledDatabase) {
  run('docker', ['compose', '-f', 'compose.dev.yaml', 'up', '-d', '--wait', 'postgres']);
}
await recreateDatabase();
run('pnpm', ['build']);

const serverEnv = {
  NODE_ENV: 'test',
  PORT: String(port),
  DATABASE_URL: databaseUrl,
  APP_ORIGIN: origin,
  BETTER_AUTH_SECRET: 'e2e-only-secret-not-used-anywhere-else-0123456789',
  AUTH_MODE: 'test',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  SIGN_IN_RATE_LIMIT_MAX: '10000',
  WRITE_RATE_LIMIT_MAX: '10000',
  WEB_DIST_DIR: fileURLToPath(new URL('../apps/web/dist', import.meta.url)),
};
run('pnpm', ['db:migrate'], serverEnv);
run('pnpm', ['db:seed'], serverEnv);

const serverLog = openSync(fileURLToPath(new URL('server.log', import.meta.url)), 'w');
const server = spawn('node', ['apps/api/dist/index.js'], {
  cwd: repoRoot,
  stdio: ['ignore', serverLog, serverLog],
  env: { ...process.env, ...serverEnv },
});

let exitCode = 1;
try {
  await waitUntilHealthy(server);
  const tests = spawnSync(
    'pnpm',
    ['--filter', '@grocery-planner/e2e', 'exec', 'playwright', 'test', ...process.argv.slice(2)],
    { cwd: repoRoot, stdio: 'inherit', env: { ...process.env, E2E_BASE_URL: origin } },
  );
  exitCode = tests.status ?? 1;
} finally {
  await stopServer(server);
}
process.exit(exitCode);
