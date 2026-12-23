import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (process.env.CI || !existsSync('.git')) {
  process.exit(0);
}

const result = spawnSync('pnpm', ['exec', 'lefthook', 'install'], { stdio: 'inherit' });
process.exit(result.status ?? 1);
