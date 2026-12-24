import { sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

// The database's own collation sorts by code point, which puts "Żabka" and "aldi" after "Zoo".
export const alphabetical = (column: PgColumn): SQL => sql`${column} collate "und-x-icu"`;
