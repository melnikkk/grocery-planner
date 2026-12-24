import type { Transaction } from './client';
import { insertStarterProducts } from './insert-starter-products';
import { households } from './schema';

export const insertHousehold = async (
  transaction: Transaction,
  { name, timeZone }: { name: string; timeZone: string },
): Promise<{ id: string }> => {
  const [household] = await transaction
    .insert(households)
    .values({ name, timeZone })
    .returning({ id: households.id });
  if (household === undefined) {
    throw new Error('Household insert returned no row');
  }
  await insertStarterProducts(transaction, household.id);
  return household;
};
