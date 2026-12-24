import { createServer } from 'node:net';
import { z } from 'zod';
import { createApp, type AppRoutes } from '../../src/app';
import type { Config } from '../../src/platform/config';
import { createDatabase } from '../../src/db/client';
import { createEventBus, type EventBus } from '../../src/platform/event-bus';
import { createLogger } from '../../src/platform/logger';
import type { RateLimits } from '../../src/platform/http/rate-limit';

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

export const testAuthSecret = 'test-only-secret-with-more-than-thirty-two-characters';
export const testAppOrigin = 'http://localhost:5173';

const generousRateLimits: RateLimits = {
  signIn: { limit: 1_000, windowMs: 60_000 },
  write: { limit: 1_000, windowMs: 60_000 },
};

interface TestAppOptions {
  databaseUrl: string;
  queryTimeoutMs?: number;
  routes?: AppRoutes;
  webRoot?: string;
  config?: Partial<Config>;
  rateLimits?: RateLimits;
  events?: EventBus;
}

export const createTestApp = ({
  databaseUrl,
  queryTimeoutMs,
  routes,
  webRoot,
  config: overrides,
  rateLimits = generousRateLimits,
  events = createEventBus(),
}: TestAppOptions) => {
  const logs: Array<LogLine> = [];
  const logger = createLogger({
    destination: { write: (line: string) => void logs.push(parseLogLine(line)) },
  });
  const database = createDatabase({ url: databaseUrl, logger, queryTimeoutMs });
  const config: Config = {
    NODE_ENV: 'test',
    PORT: 0,
    DATABASE_URL: databaseUrl,
    APP_ORIGIN: testAppOrigin,
    BETTER_AUTH_SECRET: testAuthSecret,
    AUTH_MODE: 'test',
    ...overrides,
  };
  const app = createApp({ config, database, logger, events, webRoot, rateLimits }, routes);
  return { app, config, database, logs, events, close: () => database.$client.end() };
};
