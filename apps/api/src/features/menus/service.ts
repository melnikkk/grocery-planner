import { and, desc, eq, gt, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import {
  shiftedDay,
  type DishChange,
  type DishInput,
  type Menu,
  type MenuCopy,
  type MenuDish,
  type MenuInput,
  type MenuOverview,
  type MenuSummary,
} from '@grocery-planner/shared';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { menuCurrent, menuEnded } from '../../db/menu-dates';
import { currentRecipesOf } from '../../db/not-deleted';
import { recipeProductIds } from '../../db/recipe-product-ids';
import { menuDishes, menus, recipes } from '../../db/schema';
import { DomainError, notFound } from '../../platform/domain-error';
import { recalculateLists } from '../list/recalculation';
import { countLinesByMenu } from '../list/service';

const summaryColumns = {
  id: menus.id,
  startDate: menus.startDate,
  endDate: menus.endDate,
  ended: menuEnded,
  current: menuCurrent,
};

const ownMenu = (householdId: string, menuId: string) =>
  and(eq(menus.id, menuId), eq(menus.householdId, householdId));

// Dishes have no household of their own, so they are reached through their menu.
const ownDish = (transaction: Transaction, householdId: string, menuId: string, dishId: string) =>
  and(
    eq(menuDishes.id, dishId),
    inArray(
      menuDishes.menuId,
      transaction.select({ id: menus.id }).from(menus).where(ownMenu(householdId, menuId)),
    ),
  );

const findSummary = async (
  reader: Database | Transaction,
  householdId: string,
  menuId: string,
): Promise<MenuSummary> => {
  const [menu] = await reader
    .select(summaryColumns)
    .from(menus)
    .where(ownMenu(householdId, menuId));
  if (menu === undefined) {
    throw notFound();
  }
  return menu;
};

// Deleted recipes are included, because a menu keeps showing them.
const selectDishes = (
  reader: Database | Transaction,
  condition: SQL | undefined,
): Promise<Array<MenuDish>> =>
  reader
    .select({
      id: menuDishes.id,
      recipe: {
        id: recipes.id,
        name: recipes.name,
        deleted: sql<boolean>`${recipes.deletedAt} is not null`,
        productIds: recipeProductIds,
      },
      portions: menuDishes.portions,
      day: menuDishes.day,
    })
    .from(menuDishes)
    .innerJoin(recipes, eq(recipes.id, menuDishes.recipeId))
    .where(condition)
    .orderBy(menuDishes.createdAt, menuDishes.id);

const withDishes = async (reader: Database | Transaction, menu: MenuSummary): Promise<Menu> => ({
  ...menu,
  dishes: await selectDishes(reader, eq(menuDishes.menuId, menu.id)),
});

// In the order of a menu's page: by day, with the dishes for any day last.
const selectDishNames = (database: Database, householdId: string) =>
  database
    .select({ menuId: menuDishes.menuId, name: recipes.name })
    .from(menuDishes)
    .innerJoin(menus, eq(menus.id, menuDishes.menuId))
    .innerJoin(recipes, eq(recipes.id, menuDishes.recipeId))
    .where(eq(menus.householdId, householdId))
    .orderBy(menuDishes.day, menuDishes.createdAt, menuDishes.id);

export const listMenus = async (
  database: Database,
  householdId: string,
): Promise<Array<MenuOverview>> => {
  const [summaries, dishes, lineCounts] = await Promise.all([
    database
      .select(summaryColumns)
      .from(menus)
      .where(eq(menus.householdId, householdId))
      .orderBy(desc(menus.startDate), desc(menus.endDate), desc(menus.createdAt), desc(menus.id)),
    selectDishNames(database, householdId),
    countLinesByMenu(database, householdId),
  ]);
  const dishesByMenu = Map.groupBy(dishes, ({ menuId }) => menuId);
  return summaries.map((menu) => ({
    ...menu,
    dishNames: (dishesByMenu.get(menu.id) ?? []).map(({ name }) => name),
    shopping: lineCounts.get(menu.id) ?? { taken: 0, open: 0 },
  }));
};

export const findMenu = async (
  database: Database,
  householdId: string,
  menuId: string,
): Promise<Menu> => withDishes(database, await findSummary(database, householdId, menuId));

const insertMenu = async (
  transaction: Transaction,
  householdId: string,
  dates: MenuInput,
): Promise<MenuSummary> => {
  const [menu] = await transaction
    .insert(menus)
    .values({ householdId, ...dates })
    .returning(summaryColumns);
  if (menu === undefined) {
    throw new Error('Menu insert returned no row');
  }
  return menu;
};

export const addMenu = (
  dependencies: ChangeDependencies,
  householdId: string,
  input: MenuInput,
): Promise<Menu> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const menu = await insertMenu(transaction, householdId, input);
    afterCommit.publish({ topic: 'menus' });
    return { ...menu, dishes: [] };
  });

// Dishes whose recipe was deleted are left out, because it can no longer be added to a menu.
const copyDishes = async (
  transaction: Transaction,
  householdId: string,
  source: MenuSummary,
  copy: MenuSummary,
): Promise<void> => {
  const dishes = await transaction
    .select({
      recipeId: menuDishes.recipeId,
      portions: menuDishes.portions,
      day: menuDishes.day,
      createdAt: menuDishes.createdAt,
    })
    .from(menuDishes)
    .innerJoin(recipes, eq(recipes.id, menuDishes.recipeId))
    .where(and(eq(menuDishes.menuId, source.id), currentRecipesOf(householdId)));
  if (dishes.length === 0) {
    return;
  }
  await transaction.insert(menuDishes).values(
    dishes.map(({ recipeId, portions, day, createdAt }) => ({
      menuId: copy.id,
      recipeId,
      portions,
      day: day === null ? null : shiftedDay(day, source.startDate, copy.startDate),
      // A menu shows its dishes in the order they were added, which the copy keeps.
      createdAt,
    })),
  );
};

export const copyMenu = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  { startDate }: MenuCopy,
): Promise<Menu> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const source = await findSummary(transaction, householdId, menuId);
    const copy = await insertMenu(transaction, householdId, {
      startDate,
      endDate: shiftedDay(source.endDate, source.startDate, startDate),
    });
    await copyDishes(transaction, householdId, source, copy);
    await recalculateLists(transaction, afterCommit, householdId, [copy.id]);
    afterCommit.publish({ topic: 'menus' });
    return withDishes(transaction, copy);
  });

const unassignDaysOutside = async (
  transaction: Transaction,
  { id, startDate, endDate }: MenuSummary,
): Promise<void> => {
  await transaction
    .update(menuDishes)
    .set({ day: null })
    .where(
      and(
        eq(menuDishes.menuId, id),
        or(lt(menuDishes.day, startDate), gt(menuDishes.day, endDate)),
      ),
    );
};

export const changeMenuDates = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  input: MenuInput,
): Promise<Menu> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [menu] = await transaction
      .update(menus)
      .set(input)
      .where(ownMenu(householdId, menuId))
      .returning(summaryColumns);
    if (menu === undefined) {
      throw notFound();
    }
    await unassignDaysOutside(transaction, menu);
    // A menu whose end date is today or later again catches up with its dishes.
    await recalculateLists(transaction, afterCommit, householdId, [menuId]);
    afterCommit.publish({ topic: 'menus' });
    return withDishes(transaction, menu);
  });

export const deleteMenu = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const deleted = await transaction
      .delete(menus)
      .where(ownMenu(householdId, menuId))
      .returning({ id: menus.id });
    if (deleted.length === 0) {
      throw notFound();
    }
    afterCommit.publish({ topic: 'menus' });
  });

const ownRecipePortions = async (
  transaction: Transaction,
  householdId: string,
  recipeId: string,
): Promise<number> => {
  const [recipe] = await transaction
    .select({ portions: recipes.portions })
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), currentRecipesOf(householdId)));
  if (recipe === undefined) {
    throw new DomainError('conflict', 'RECIPE_NOT_FOUND', 'This recipe does not exist');
  }
  return recipe.portions;
};

const findDish = async (
  transaction: Transaction,
  householdId: string,
  menuId: string,
  dishId: string,
): Promise<MenuDish> => {
  const [dish] = await selectDishes(transaction, ownDish(transaction, householdId, menuId, dishId));
  if (dish === undefined) {
    throw notFound();
  }
  return dish;
};

// The database cannot check this, because the dates belong to the menu.
const assertDayInMenu = ({ startDate, endDate }: MenuSummary, day: string): void => {
  if (day < startDate || day > endDate) {
    throw new DomainError('conflict', 'DAY_OUTSIDE_MENU', 'This day is not in the menu');
  }
};

export const addDish = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  { recipeId, portions, day = null }: DishInput,
): Promise<MenuDish> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const menu = await findSummary(transaction, householdId, menuId);
    if (day !== null) {
      assertDayInMenu(menu, day);
    }
    const recipePortions = await ownRecipePortions(transaction, householdId, recipeId);
    const [dish] = await transaction
      .insert(menuDishes)
      .values({ menuId, recipeId, portions: portions ?? recipePortions, day })
      .returning({ id: menuDishes.id });
    if (dish === undefined) {
      throw new Error('Dish insert returned no row');
    }
    await recalculateLists(transaction, afterCommit, householdId, [menuId]);
    afterCommit.publish({ topic: 'menus' });
    return findDish(transaction, householdId, menuId, dish.id);
  });

export const changeDish = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  dishId: string,
  change: DishChange,
): Promise<MenuDish> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    if (typeof change.day === 'string') {
      assertDayInMenu(await findSummary(transaction, householdId, menuId), change.day);
    }
    await transaction
      .update(menuDishes)
      .set(change)
      .where(ownDish(transaction, householdId, menuId, dishId));
    const dish = await findDish(transaction, householdId, menuId, dishId);
    if (change.portions !== undefined) {
      await recalculateLists(transaction, afterCommit, householdId, [menuId]);
    }
    afterCommit.publish({ topic: 'menus' });
    return dish;
  });

export const removeDish = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  dishId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const removed = await transaction
      .delete(menuDishes)
      .where(ownDish(transaction, householdId, menuId, dishId))
      .returning({ id: menuDishes.id });
    if (removed.length === 0) {
      throw notFound();
    }
    await recalculateLists(transaction, afterCommit, householdId, [menuId]);
    afterCommit.publish({ topic: 'menus' });
  });
