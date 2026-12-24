import { and, desc, eq, inArray, type SQL } from 'drizzle-orm';
import type { Menu, MenuDish, MenuInput, MenuSummary } from '@grocery-planner/shared';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { currentRecipesOf } from '../../db/not-deleted';
import { menuDishes, menus, recipes } from '../../db/schema';
import { DomainError, notFound } from '../../platform/domain-error';

const summaryColumns = { id: menus.id, startDate: menus.startDate, endDate: menus.endDate };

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
      recipe: { id: recipes.id, name: recipes.name },
      portions: menuDishes.portions,
    })
    .from(menuDishes)
    .innerJoin(recipes, eq(recipes.id, menuDishes.recipeId))
    .where(condition)
    .orderBy(menuDishes.createdAt, menuDishes.id);

export const listMenus = (database: Database, householdId: string): Promise<Array<MenuSummary>> =>
  database
    .select(summaryColumns)
    .from(menus)
    .where(eq(menus.householdId, householdId))
    .orderBy(desc(menus.startDate), desc(menus.endDate), desc(menus.createdAt), desc(menus.id));

export const findMenu = async (
  database: Database,
  householdId: string,
  menuId: string,
): Promise<Menu> => {
  const menu = await findSummary(database, householdId, menuId);
  return { ...menu, dishes: await selectDishes(database, eq(menuDishes.menuId, menu.id)) };
};

export const addMenu = (
  dependencies: ChangeDependencies,
  householdId: string,
  input: MenuInput,
): Promise<Menu> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [menu] = await transaction
      .insert(menus)
      .values({ householdId, ...input })
      .returning(summaryColumns);
    if (menu === undefined) {
      throw new Error('Menu insert returned no row');
    }
    afterCommit.publish({ topic: 'menus' });
    return { ...menu, dishes: [] };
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

export const addDish = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  recipeId: string,
): Promise<MenuDish> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await findSummary(transaction, householdId, menuId);
    const portions = await ownRecipePortions(transaction, householdId, recipeId);
    const [dish] = await transaction
      .insert(menuDishes)
      .values({ menuId, recipeId, portions })
      .returning({ id: menuDishes.id });
    if (dish === undefined) {
      throw new Error('Dish insert returned no row');
    }
    afterCommit.publish({ topic: 'menus' });
    return findDish(transaction, householdId, menuId, dish.id);
  });

export const changeDish = (
  dependencies: ChangeDependencies,
  householdId: string,
  menuId: string,
  dishId: string,
  portions: number,
): Promise<MenuDish> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await transaction
      .update(menuDishes)
      .set({ portions })
      .where(ownDish(transaction, householdId, menuId, dishId));
    const dish = await findDish(transaction, householdId, menuId, dishId);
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
    afterCommit.publish({ topic: 'menus' });
  });
