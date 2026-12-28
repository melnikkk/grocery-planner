import { eq, sql } from 'drizzle-orm';
import { QueryBuilder } from 'drizzle-orm/pg-core';
import { recipeIngredients, recipes } from './schema';

// The products of a selected recipe in the order of its ingredients. A subquery, because a column
// written directly into the SQL of a select from one table loses the name of its table.
export const recipeProductIds = sql<Array<string>>`array${new QueryBuilder()
  .select({ productId: recipeIngredients.productId })
  .from(recipeIngredients)
  .where(eq(recipeIngredients.recipeId, recipes.id))
  .orderBy(recipeIngredients.position)}`;
