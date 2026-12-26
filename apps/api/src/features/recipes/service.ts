import { and, count, eq, inArray } from 'drizzle-orm';
import type { Recipe, RecipeInput, RecipeOverview } from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { currentProductsOf, currentRecipesOf } from '../../db/not-deleted';
import { products, recipeIngredients, recipes } from '../../db/schema';
import { DomainError, notFound } from '../../platform/domain-error';
import { recalculateListsWithRecipe } from '../list/recalculation';

const summaryColumns = { id: recipes.id, name: recipes.name, portions: recipes.portions };

const ownRecipe = (householdId: string, recipeId: string) =>
  and(eq(recipes.id, recipeId), currentRecipesOf(householdId));

const assertOwnProducts = async (
  transaction: Transaction,
  householdId: string,
  productIds: ReadonlyArray<string>,
): Promise<void> => {
  const own = await transaction
    .select({ id: products.id })
    .from(products)
    .where(and(inArray(products.id, [...productIds]), currentProductsOf(householdId)));
  const ownIds = new Set(own.map(({ id }) => id));
  const missing = productIds.filter((id) => !ownIds.has(id));
  if (missing.length > 0) {
    throw new DomainError('conflict', 'PRODUCT_NOT_FOUND', 'A product does not exist', {
      productIds: missing,
    });
  }
};

const ingredientsOf = async (
  reader: Database | Transaction,
  recipeId: string,
): Promise<Recipe['ingredients']> => {
  const rows = await reader
    .select({
      product: { id: products.id, name: products.name, unit: products.unit },
      amount: recipeIngredients.amount,
      unit: recipeIngredients.unit,
    })
    .from(recipeIngredients)
    .innerJoin(products, eq(products.id, recipeIngredients.productId))
    .where(eq(recipeIngredients.recipeId, recipeId))
    .orderBy(recipeIngredients.position);
  return rows.map(({ product, amount, unit }) => ({
    product,
    quantity: amount === null || unit === null ? null : { amount, unit },
  }));
};

export const listRecipes = (
  database: Database,
  householdId: string,
): Promise<Array<RecipeOverview>> =>
  database
    .select({ ...summaryColumns, ingredientCount: count(recipeIngredients.productId) })
    .from(recipes)
    .leftJoin(recipeIngredients, eq(recipeIngredients.recipeId, recipes.id))
    .where(currentRecipesOf(householdId))
    .groupBy(recipes.id)
    .orderBy(alphabetical(recipes.name));

export const findRecipe = async (
  reader: Database | Transaction,
  householdId: string,
  recipeId: string,
): Promise<Recipe> => {
  const [recipe] = await reader
    .select({ ...summaryColumns, sourceUrl: recipes.sourceUrl, note: recipes.note })
    .from(recipes)
    .where(ownRecipe(householdId, recipeId));
  if (recipe === undefined) {
    throw notFound();
  }
  return { ...recipe, ingredients: await ingredientsOf(reader, recipe.id) };
};

const replaceIngredients = async (
  transaction: Transaction,
  householdId: string,
  recipeId: string,
  ingredients: RecipeInput['ingredients'],
): Promise<void> => {
  await assertOwnProducts(
    transaction,
    householdId,
    ingredients.map(({ productId }) => productId),
  );
  await transaction.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId));
  await transaction.insert(recipeIngredients).values(
    ingredients.map(({ productId, quantity }, position) => ({
      recipeId,
      productId,
      amount: quantity?.amount ?? null,
      unit: quantity?.unit ?? null,
      position,
    })),
  );
};

export const addRecipe = (
  dependencies: ChangeDependencies,
  householdId: string,
  { ingredients, ...columns }: RecipeInput,
): Promise<Recipe> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [recipe] = await transaction
      .insert(recipes)
      .values({ householdId, ...columns })
      .returning({ id: recipes.id });
    if (recipe === undefined) {
      throw new Error('Recipe insert returned no row');
    }
    await replaceIngredients(transaction, householdId, recipe.id, ingredients);
    afterCommit.publish({ topic: 'recipes' });
    return findRecipe(transaction, householdId, recipe.id);
  });

export const updateRecipe = (
  dependencies: ChangeDependencies,
  householdId: string,
  recipeId: string,
  { ingredients, ...columns }: RecipeInput,
): Promise<Recipe> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [recipe] = await transaction
      .update(recipes)
      .set(columns)
      .where(ownRecipe(householdId, recipeId))
      .returning({ id: recipes.id });
    if (recipe === undefined) {
      throw notFound();
    }
    await replaceIngredients(transaction, householdId, recipe.id, ingredients);
    await recalculateListsWithRecipe(transaction, afterCommit, householdId, recipe.id);
    afterCommit.publish({ topic: 'recipes' });
    // Menus show recipe names.
    afterCommit.publish({ topic: 'menus' });
    return findRecipe(transaction, householdId, recipe.id);
  });

export const deleteRecipe = (
  dependencies: ChangeDependencies,
  householdId: string,
  recipeId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const deleted = await transaction
      .update(recipes)
      .set({ deletedAt: new Date() })
      .where(ownRecipe(householdId, recipeId))
      .returning({ id: recipes.id });
    if (deleted.length === 0) {
      throw notFound();
    }
    afterCommit.publish({ topic: 'recipes' });
    // Menus say which of their recipes were deleted.
    afterCommit.publish({ topic: 'menus' });
  });
