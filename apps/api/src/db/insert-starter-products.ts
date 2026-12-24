import type { Transaction } from './client';
import { products } from './schema';
import { starterProducts } from './starter-products';

export const insertStarterProducts = async (
  transaction: Transaction,
  householdId: string,
): Promise<number> => {
  const added = await transaction
    .insert(products)
    .values(starterProducts.map(({ name, unit }) => ({ householdId, name, unit })))
    .onConflictDoNothing()
    .returning({ id: products.id });
  return added.length;
};
