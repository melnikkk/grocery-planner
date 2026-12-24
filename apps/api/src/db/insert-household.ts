import type { Transaction } from './client';
import { households, products } from './schema';
import { starterProducts } from './starter-products';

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
  await transaction.insert(products).values(
    starterProducts.map(({ name: productName, unit }) => ({
      householdId: household.id,
      name: productName,
      unit,
    })),
  );
  return household;
};
