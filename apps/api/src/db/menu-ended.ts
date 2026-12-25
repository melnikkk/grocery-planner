import { sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { households, menus } from './schema';

// Drizzle drops the table from a column in a query of one table, which a subquery cannot bear.
const qualified = (column: PgColumn) => sql`${column.table}.${sql.identifier(column.name)}`;

// Ended menus keep their lists. "Today" is the day in the household's time zone.
export const menuEnded = sql<boolean>`${qualified(menus.endDate)} < (now() at time zone (select ${qualified(households.timeZone)} from ${households} where ${qualified(households.id)} = ${qualified(menus.householdId)}))::date`;
