import { createServer } from 'node:net';
import type { Router } from 'express';
import { z } from 'zod';
import { createApp } from '../../src/app';
import type { Config } from '../../src/config';
import { createDatabase } from '../../src/db/client';
import { createLogger } from '../../src/logger';

const logLineSchema = z.record(z.string(), z.unknown());

export type LogLine = z.infer<typeof logLineSchema>;

export const parseLogLine = (line: string): LogLine => logLineSchema.parse(JSON.parse(line));

const freeClosedPort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });

export const unreachableDatabaseUrl = async (): Promise<string> =>
  `postgres://user:pass@127.0.0.1:${await freeClosedPort()}/none`;

interface TestAppOptions {
  databaseUrl: string;
  queryTimeoutMs?: number;
  mountRoutes?: (api: Router) => void;
  webRoot?: string;
}

export const createTestApp = ({
  databaseUrl,
  queryTimeoutMs,
  mountRoutes,
  webRoot,
}: TestAppOptions) => {
  const logs: Array<LogLine> = [];
  const logger = createLogger({
    destination: { write: (line: string) => void logs.push(parseLogLine(line)) },
  });
  const database = createDatabase({ url: databaseUrl, logger, queryTimeoutMs });
  const config: Config = { NODE_ENV: 'test', PORT: 0, DATABASE_URL: databaseUrl };
  const app = createApp({ config, database, logger, webRoot }, mountRoutes);
  return { app, database, logs, close: () => database.$client.end() };
};
