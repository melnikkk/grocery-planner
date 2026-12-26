import { and, eq, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  placedLine,
  type OneOffLine,
  type ListGroup,
  type ListLine,
} from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import type { Database, Transaction } from '../../db/client';
import { listItems, menus, stores } from '../../db/schema';
import { notFound } from '../../platform/domain-error';
import { customQuantityOf, needOfRow, packOf, type LineRow } from './line-amounts';

type LineStore = { id: string; name: string } | null;

const movedStores = alias(stores, 'moved_stores');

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

const groupOf = (group: LineRow['group'], store: LineStore): ListGroup => {
  if (group !== 'store') {
    return { kind: group };
  }
  if (store === null) {
    throw new Error('A line in a store group has no store');
  }
  return { kind: group, store };
};

const oneOffStatusOf = (status: LineRow['status']): OneOffLine['status'] => {
  if (status === 'at_home') {
    throw new Error('An extra is marked as at home');
  }
  return status;
};

const toListLine = (line: LineRow, store: LineStore, movedStore: LineStore): ListLine => {
  const placement = placedLine(
    groupOf(line.group, store),
    line.movedGroup === null ? null : groupOf(line.movedGroup, movedStore),
  );
  if (line.productId === null) {
    return {
      kind: 'one_off',
      id: line.id,
      name: line.name,
      quantity: customQuantityOf(line),
      status: oneOffStatusOf(line.status),
      ...placement,
    };
  }
  return {
    kind: 'product',
    id: line.id,
    productId: line.productId,
    name: line.name,
    brandNote: line.brandNote,
    pack: packOf(line),
    need: needOfRow(line),
    isNeeded: line.isNeeded,
    extra: null,
    customQuantity: customQuantityOf(line),
    status: line.status,
    ...placement,
  };
};

export const selectLines = async (
  database: Database | Transaction,
  condition: SQL | undefined,
): Promise<Array<ListLine>> => {
  const rows = await database
    .select({
      line: listItems,
      store: { id: stores.id, name: stores.name },
      movedStore: { id: movedStores.id, name: movedStores.name },
    })
    .from(listItems)
    .leftJoin(stores, eq(stores.id, listItems.storeId))
    .leftJoin(movedStores, eq(movedStores.id, listItems.movedStoreId))
    .where(condition)
    .orderBy(alphabetical(listItems.name), listItems.id);
  return rows.map(({ line, store, movedStore }) => toListLine(line, store, movedStore));
};

export const menusWithLines = async (
  transaction: Transaction,
  householdId: string,
  condition: SQL | undefined,
): Promise<Array<string>> => {
  const lines = await transaction
    .selectDistinct({ menuId: listItems.menuId })
    .from(listItems)
    .where(and(condition, eq(listItems.householdId, householdId)));
  return lines.map(({ menuId }) => menuId);
};
