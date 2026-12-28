import { and, inArray } from 'drizzle-orm';
import { DomainError } from '../platform/domain-error';
import type { Transaction } from './client';
import { currentProductsOf } from './not-deleted';
import { products } from './schema';

export const assertOwnProducts = async (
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
