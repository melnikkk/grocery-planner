import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const composeArgs = ['compose', '-f', 'compose.dev.yaml'];

const runOrExit = (command, args) => {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env');
  console.log('Created .env from .env.example');
}

runOrExit('docker', [...composeArgs, 'up', '-d', '--wait', 'postgres']);
runOrExit('pnpm', ['db:migrate']);
if (parseEnv(readFileSync('.env', 'utf8')).AUTH_MODE === 'test') {
  runOrExit('pnpm', ['db:seed']);
}

const children = [
  spawn('pnpm', ['--filter', '@grocery-planner/api', 'dev'], {
    stdio: 'inherit',
    detached: true,
  }),
  spawn('pnpm', ['--filter', '@grocery-planner/web', 'dev'], {
    stdio: 'inherit',
    detached: true,
  }),
];

let stopping = false;
const stop = (signal) => {
  stopping = true;
  for (const child of children) {
    if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
      process.kill(-child.pid, signal);
    }
  }
};

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => stop(signal));
}

const exits = children.map((child) => new Promise((resolve) => child.once('exit', resolve)));
await Promise.race(exits);
const exitedUnexpectedly = !stopping;
if (exitedUnexpectedly) {
  stop('SIGTERM');
}
await Promise.all(exits);
process.exit(exitedUnexpectedly ? 1 : 0);
