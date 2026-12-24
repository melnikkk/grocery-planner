import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { Client } from 'pg';
import type { TestProject } from 'vitest/node';
import { createDatabase } from '../../src/db/client';
import { runMigrations } from '../../src/db/migrate';
import { createLogger } from '../../src/platform/logger';
import { assertTestDatabase, withDatabaseName } from './test-database';

declare module 'vitest' {
  interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

const composeFile = fileURLToPath(new URL('../../../../compose.dev.yaml', import.meta.url));
const envFile = fileURLToPath(new URL('../../../../.env', import.meta.url));
const bundledTestDatabaseUrl =
  'postgres://grocery_planner:grocery_planner@127.0.0.1:5433/grocery_planner_test';
const missingDatabaseCode = '3D000';

const developmentDatabaseUrl = (): string | undefined =>
  process.env.DATABASE_URL ??
  (existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')).DATABASE_URL : undefined);

const startBundledDatabase = (): void => {
  execFileSync('docker', ['compose', '-f', composeFile, 'up', '-d', '--wait', 'postgres'], {
    stdio: 'inherit',
  });
};

const probe = async (url: string): Promise<void> => {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5_000 });
  await client.connect();
  await client.end();
};

const createMissingDatabase = async (url: string): Promise<void> => {
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  const admin = new Client({
    connectionString: withDatabaseName(url, 'postgres'),
    connectionTimeoutMillis: 5_000,
  });
  await admin.connect();
  try {
    await admin.query(`create database ${name}`);
  } finally {
    await admin.end();
  }
};

const ensureDatabase = async (url: string): Promise<void> => {
  try {
    await probe(url);
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === missingDatabaseCode)) {
      throw error;
    }
    await createMissingDatabase(url);
  }
};

export default async function setup(project: TestProject): Promise<void> {
  const override = process.env.TEST_DATABASE_URL;
  const url = override ?? bundledTestDatabaseUrl;
  assertTestDatabase(url, developmentDatabaseUrl());
  if (override === undefined) {
    startBundledDatabase();
  }
  await ensureDatabase(url);
  const database = createDatabase({ url, logger: createLogger({ level: 'silent' }) });
  try {
    await runMigrations(database);
  } finally {
    await database.$client.end();
  }
  project.provide('testDatabaseUrl', url);
}
