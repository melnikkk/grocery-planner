import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type { Logger } from '../platform/logger';
import { schema } from './schema';

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

const defaultQueryTimeoutMs = 10_000;
const connectTimeoutMs = 2_000;

interface DatabaseOptions {
  url: string;
  logger: Logger;
  queryTimeoutMs?: number;
}

export const createDatabase = ({
  url,
  logger,
  queryTimeoutMs = defaultQueryTimeoutMs,
}: DatabaseOptions): Database => {
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: connectTimeoutMs,
    statement_timeout: queryTimeoutMs,
    query_timeout: queryTimeoutMs,
  });
  pool.on('error', (error) => {
    logger.warn({ err: error }, 'idle database connection failed');
  });
  return drizzle(pool, { schema });
};
