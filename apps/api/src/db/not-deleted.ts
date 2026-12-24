import { and, eq, isNull, type SQL } from 'drizzle-orm';
import { products, recipes } from './schema';

// Deleted products and recipes keep their rows, so queries must leave them out.
export const currentProductsOf = (householdId: string): SQL | undefined =>
  and(eq(products.householdId, householdId), isNull(products.deletedAt));

export const currentRecipesOf = (householdId: string): SQL | undefined =>
  and(eq(recipes.householdId, householdId), isNull(recipes.deletedAt));
