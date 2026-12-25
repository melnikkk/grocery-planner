import { and, eq, type SQL } from 'drizzle-orm';
import type { ExtraLine, ListLine, MenuLine } from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import type { Database, Transaction } from '../../db/client';
import { listItems, menus, stores } from '../../db/schema';
import { notFound } from '../../platform/domain-error';

type LineRow = typeof listItems.$inferSelect;
type LineStore = { id: string; name: string } | null;

export const assertOwnMenu = async (
  database: Database | Transaction,
  householdId: string,
  menuId: string,
): Promise<void> => {
  const [menu] = await database
    .select({ id: menus.id })
    .from(menus)
    .where(and(eq(menus.id, menuId), eq(menus.householdId, householdId)));
  if (menu === undefined) {
    throw notFound();
  }
};

const groupOf = (group: LineRow['group'], store: LineStore): MenuLine['group'] => {
  if (group !== 'store') {
    return { kind: group };
  }
  if (store === null) {
    throw new Error('A line in a store group has no store');
  }
  return { kind: group, store };
};

const extraGroupOf = (group: LineRow['group'], store: LineStore): ExtraLine['group'] => {
  const found = groupOf(group, store);
  if (found.kind === 'fresh') {
    throw new Error('An extra is in the buy fresh group');
  }
  return found;
};

// Nothing marks a line as taken yet.
const menuStatusOf = (status: LineRow['status']): MenuLine['status'] => {
  if (status === 'taken') {
    throw new Error('A line is marked as taken');
  }
  return status;
};

const customQuantityOf = ({ customAmount, customUnit }: LineRow): MenuLine['customQuantity'] =>
  customAmount === null || customUnit === null ? null : { amount: customAmount, unit: customUnit };

const toListLine = (line: LineRow, store: LineStore): ListLine => {
  if (line.productId === null) {
    return {
      kind: 'extra',
      id: line.id,
      name: line.name,
      quantity: customQuantityOf(line),
      group: extraGroupOf(line.group, store),
    };
  }
  return {
    kind: 'menu',
    id: line.id,
    name: line.name,
    brandNote: line.brandNote,
    pack:
      line.packAmount === null || line.packUnit === null
        ? null
        : { amount: line.packAmount, unit: line.packUnit },
    need: { g: line.needG, ml: line.needMl, pcs: line.needPcs },
    customQuantity: customQuantityOf(line),
    status: menuStatusOf(line.status),
    group: groupOf(line.group, store),
  };
};

export const selectLines = async (
  database: Database | Transaction,
  condition: SQL | undefined,
): Promise<Array<ListLine>> => {
  const rows = await database
    .select({ line: listItems, store: { id: stores.id, name: stores.name } })
    .from(listItems)
    .leftJoin(stores, eq(stores.id, listItems.storeId))
    .where(condition)
    .orderBy(alphabetical(listItems.name), listItems.id);
  return rows.map(({ line, store }) => toListLine(line, store));
};
