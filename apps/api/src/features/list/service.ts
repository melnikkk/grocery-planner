import { and, eq, inArray, notInArray, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import {
  listPlacementOf,
  needOf,
  type IngredientUse,
  type ListLine,
} from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import type { AfterCommit } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import {
  listItems,
  menuDishes,
  menus,
  products,
  recipeIngredients,
  recipes,
  stores,
} from '../../db/schema';
import { notFound } from '../../platform/domain-error';
import { inSequence } from '../../platform/in-sequence';

// One statement takes at most 65,535 parameters.
const linesPerInsert = 1000;

type NewLine = typeof listItems.$inferInsert;

const groupOf = (
  group: NewLine['group'],
  store: { id: string; name: string } | null,
): ListLine['group'] => {
  if (group !== 'store') {
    return { kind: group };
  }
  if (store === null) {
    throw new Error('A line in a store group has no store');
  }
  return { kind: group, store };
};

export const findList = async (
  database: Database,
  householdId: string,
  menuId: string,
): Promise<Array<ListLine>> => {
  const [menu] = await database
    .select({ id: menus.id })
    .from(menus)
    .where(and(eq(menus.id, menuId), eq(menus.householdId, householdId)));
  if (menu === undefined) {
    throw notFound();
  }
  const rows = await database
    .select({ line: listItems, store: { id: stores.id, name: stores.name } })
    .from(listItems)
    .leftJoin(stores, eq(stores.id, listItems.storeId))
    .where(and(eq(listItems.menuId, menuId), eq(listItems.householdId, householdId)))
    .orderBy(alphabetical(listItems.name), listItems.id);
  return rows.map(({ line, store }) => ({
    id: line.id,
    name: line.name,
    brandNote: line.brandNote,
    pack:
      line.packAmount === null || line.packUnit === null
        ? null
        : { amount: line.packAmount, unit: line.packUnit },
    need: { g: line.needG, ml: line.needMl, pcs: line.needPcs },
    group: groupOf(line.group, store),
  }));
};

// Deleted recipes and products are included, because a menu keeps counting them.
const selectIngredientUses = (
  transaction: Transaction,
  householdId: string,
  menuIds: ReadonlyArray<string>,
) =>
  transaction
    .select({
      menuId: menus.id,
      product: {
        id: products.id,
        name: products.name,
        brandNote: products.brandNote,
        packAmount: products.packAmount,
        packUnit: products.packUnit,
        storeId: products.storeId,
        buyFresh: products.buyFresh,
      },
      amount: recipeIngredients.amount,
      unit: recipeIngredients.unit,
      portions: menuDishes.portions,
      recipePortions: recipes.portions,
    })
    .from(menuDishes)
    .innerJoin(menus, eq(menus.id, menuDishes.menuId))
    .innerJoin(recipes, eq(recipes.id, menuDishes.recipeId))
    .innerJoin(recipeIngredients, eq(recipeIngredients.recipeId, recipes.id))
    .innerJoin(products, eq(products.id, recipeIngredients.productId))
    .where(and(inArray(menus.id, [...menuIds]), eq(menus.householdId, householdId)));

type IngredientUseRow = Awaited<ReturnType<typeof selectIngredientUses>>[number];

interface NeededProduct {
  menuId: string;
  product: IngredientUseRow['product'];
  uses: Array<IngredientUse>;
}

const neededProducts = (rows: ReadonlyArray<IngredientUseRow>): Array<NeededProduct> => {
  const needed = new Map<string, NeededProduct>();
  for (const { menuId, product, amount, unit, portions, recipePortions } of rows) {
    const key = `${menuId} ${product.id}`;
    const entry = needed.get(key) ?? { menuId, product, uses: [] };
    entry.uses.push({
      quantity: amount === null || unit === null ? null : { amount, unit },
      portions,
      recipePortions,
    });
    needed.set(key, entry);
  }
  return [...needed.values()];
};

const toLine = (householdId: string, { menuId, product, uses }: NeededProduct): NewLine => {
  const need = needOf(uses);
  const { group, storeId } = listPlacementOf(product);
  return {
    householdId,
    menuId,
    productId: product.id,
    name: product.name,
    brandNote: product.brandNote,
    packAmount: product.packAmount,
    packUnit: product.packUnit,
    needG: need.g,
    needMl: need.ml,
    needPcs: need.pcs,
    group,
    storeId,
  };
};

const proposed = (column: PgColumn): SQL => sql`excluded.${sql.identifier(column.name)}`;

// An existing line is updated in place, so that it keeps its ID.
const saveLines = async (
  transaction: Transaction,
  lines: ReadonlyArray<NewLine>,
): Promise<Array<string>> => {
  const saved = await transaction
    .insert(listItems)
    .values([...lines])
    .onConflictDoUpdate({
      target: [listItems.menuId, listItems.productId],
      set: {
        name: proposed(listItems.name),
        brandNote: proposed(listItems.brandNote),
        packAmount: proposed(listItems.packAmount),
        packUnit: proposed(listItems.packUnit),
        needG: proposed(listItems.needG),
        needMl: proposed(listItems.needMl),
        needPcs: proposed(listItems.needPcs),
        group: proposed(listItems.group),
        storeId: proposed(listItems.storeId),
      },
    })
    .returning({ id: listItems.id });
  return saved.map(({ id }) => id);
};

const announceLists = (afterCommit: AfterCommit, menuIds: ReadonlyArray<string>): void => {
  for (const menuId of menuIds) {
    afterCommit.publish({ topic: 'list', menuId });
  }
};

export const recalculateLists = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  menuIds: ReadonlyArray<string>,
): Promise<void> => {
  const rows = await selectIngredientUses(transaction, householdId, menuIds);
  const lines = neededProducts(rows).map((needed) => toLine(householdId, needed));
  const batches = Array.from({ length: Math.ceil(lines.length / linesPerInsert) }, (_, index) =>
    lines.slice(index * linesPerInsert, (index + 1) * linesPerInsert),
  );
  const keptIds: Array<string> = [];
  await inSequence(batches, async (batch) => {
    keptIds.push(...(await saveLines(transaction, batch)));
  });
  await transaction
    .delete(listItems)
    .where(
      and(
        inArray(listItems.menuId, [...menuIds]),
        eq(listItems.householdId, householdId),
        notInArray(listItems.id, keptIds),
      ),
    );
  announceLists(afterCommit, menuIds);
};

export const recalculateListsWithRecipe = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  recipeId: string,
): Promise<void> => {
  const uses = await transaction
    .selectDistinct({ menuId: menus.id })
    .from(menuDishes)
    .innerJoin(menus, eq(menus.id, menuDishes.menuId))
    .where(and(eq(menuDishes.recipeId, recipeId), eq(menus.householdId, householdId)));
  await recalculateLists(
    transaction,
    afterCommit,
    householdId,
    uses.map(({ menuId }) => menuId),
  );
};

const menusWithLines = async (
  transaction: Transaction,
  householdId: string,
  condition: SQL,
): Promise<Array<string>> => {
  const lines = await transaction
    .selectDistinct({ menuId: listItems.menuId })
    .from(listItems)
    .where(and(condition, eq(listItems.householdId, householdId)));
  return lines.map(({ menuId }) => menuId);
};

export const recalculateListsWithProducts = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  productIds: ReadonlyArray<string>,
): Promise<void> => {
  const condition = inArray(listItems.productId, [...productIds]);
  const menuIds = await menusWithLines(transaction, householdId, condition);
  await recalculateLists(transaction, afterCommit, householdId, menuIds);
};

// Lists read store names when shown, so a renamed store only has to be announced.
export const announceListsWithStore = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  storeId: string,
): Promise<void> => {
  const condition = eq(listItems.storeId, storeId);
  announceLists(afterCommit, await menusWithLines(transaction, householdId, condition));
};

export const moveStoreLinesToAny = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  storeId: string,
): Promise<void> => {
  const moved = await transaction
    .update(listItems)
    .set({ group: 'any', storeId: null })
    .where(and(eq(listItems.storeId, storeId), eq(listItems.householdId, householdId)))
    .returning({ menuId: listItems.menuId });
  announceLists(afterCommit, [...new Set(moved.map(({ menuId }) => menuId))]);
};
