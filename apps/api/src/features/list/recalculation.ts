import { and, eq, inArray, isNotNull, not, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { AfterCommit } from '../../db/change-household';
import type { Transaction } from '../../db/client';
import { menuEnded } from '../../db/menu-dates';
import {
  listItems,
  menuDishes,
  menus,
  products,
  recipeIngredients,
  recipes,
} from '../../db/schema';
import { inSequence } from '../../platform/in-sequence';
import { announceLists } from './announce-lists';
import type { needColumns } from './line-amounts';
import { menusWithLines } from './lines';
import { endReturnedMoves } from './moves';
import { planLines } from './plan-lines';

// One statement takes at most 65,535 parameters.
const linesPerInsert = 1000;

type SavedLine = typeof listItems.$inferInsert;

const selectCurrentMenuIds = async (
  transaction: Transaction,
  householdId: string,
  menuIds: ReadonlyArray<string>,
): Promise<Array<string>> => {
  const current = await transaction
    .select({ id: menus.id })
    .from(menus)
    .where(
      and(inArray(menus.id, [...menuIds]), eq(menus.householdId, householdId), not(menuEnded)),
    );
  return current.map(({ id }) => id);
};

// Deleted recipes are included, because a menu keeps counting them.
const selectIngredientUses = (
  transaction: Transaction,
  householdId: string,
  menuIds: ReadonlyArray<string>,
) =>
  transaction
    .select({
      menuId: menus.id,
      productId: recipeIngredients.productId,
      amount: recipeIngredients.amount,
      unit: recipeIngredients.unit,
      portions: menuDishes.portions,
      recipePortions: recipes.portions,
    })
    .from(menuDishes)
    .innerJoin(menus, eq(menus.id, menuDishes.menuId))
    .innerJoin(recipes, eq(recipes.id, menuDishes.recipeId))
    .innerJoin(recipeIngredients, eq(recipeIngredients.recipeId, recipes.id))
    .where(and(inArray(menus.id, [...menuIds]), eq(menus.householdId, householdId)));

// One-off items have no product, so they are never read and never touched.
const selectProductLines = (
  transaction: Transaction,
  householdId: string,
  menuIds: ReadonlyArray<string>,
) =>
  transaction
    .select()
    .from(listItems)
    .where(
      and(
        inArray(listItems.menuId, [...menuIds]),
        eq(listItems.householdId, householdId),
        isNotNull(listItems.productId),
      ),
    )
    .orderBy(listItems.createdAt, listItems.id);

// Deleted products are included, for the same reason as deleted recipes.
const selectProducts = (
  transaction: Transaction,
  householdId: string,
  productIds: ReadonlyArray<string>,
) =>
  transaction
    .select()
    .from(products)
    .where(and(inArray(products.id, [...productIds]), eq(products.householdId, householdId)));

const proposed = (column: PgColumn): SQL => sql`excluded.${sql.identifier(column.name)}`;

// Typed by the columns of a need, so that none can be left out.
const proposedNeed: Record<keyof ReturnType<typeof needColumns>, SQL> = {
  needG: proposed(listItems.needG),
  needMl: proposed(listItems.needMl),
  needPcs: proposed(listItems.needPcs),
  needPack: proposed(listItems.needPack),
};

// An existing line is updated in place, so that it keeps its ID and what a member changed.
const saveLines = async (
  transaction: Transaction,
  lines: ReadonlyArray<SavedLine>,
): Promise<void> => {
  await transaction
    .insert(listItems)
    .values([...lines])
    .onConflictDoUpdate({
      target: listItems.id,
      set: {
        name: proposed(listItems.name),
        brandNote: proposed(listItems.brandNote),
        packAmount: proposed(listItems.packAmount),
        packUnit: proposed(listItems.packUnit),
        ...proposedNeed,
        isNeeded: proposed(listItems.isNeeded),
        group: proposed(listItems.group),
        storeId: proposed(listItems.storeId),
      },
    });
};

// Returns the menus it recalculated, which leaves out the ended ones.
export const saveRecalculatedLists = async (
  transaction: Transaction,
  householdId: string,
  menuIds: ReadonlyArray<string>,
): Promise<Array<string>> => {
  const currentIds = await selectCurrentMenuIds(transaction, householdId, menuIds);
  const uses = await selectIngredientUses(transaction, householdId, currentIds);
  const lines = await selectProductLines(transaction, householdId, currentIds);
  const productIds = new Set(
    [...uses, ...lines].map(({ productId }) => productId).filter((id) => id !== null),
  );
  const listed = await selectProducts(transaction, householdId, [...productIds]);
  const { saved, removedIds } = planLines(householdId, listed, uses, lines);
  await transaction
    .delete(listItems)
    .where(and(inArray(listItems.id, removedIds), eq(listItems.householdId, householdId)));
  const batches = Array.from({ length: Math.ceil(saved.length / linesPerInsert) }, (_, index) =>
    saved.slice(index * linesPerInsert, (index + 1) * linesPerInsert),
  );
  await inSequence(batches, (batch) => saveLines(transaction, batch));
  await endReturnedMoves(
    transaction,
    and(inArray(listItems.menuId, currentIds), eq(listItems.householdId, householdId)),
  );
  return currentIds;
};

export const recalculateLists = async (
  transaction: Transaction,
  afterCommit: AfterCommit,
  householdId: string,
  menuIds: ReadonlyArray<string>,
): Promise<void> => {
  announceLists(afterCommit, await saveRecalculatedLists(transaction, householdId, menuIds));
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
