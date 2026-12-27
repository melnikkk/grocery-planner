import type { Product } from '@grocery-planner/shared';
import { market } from './list-server';
import { productLine } from './shopping-list';

export const product = (
  number: number,
  name: string,
  overrides: Partial<Product> = {},
): Product => ({
  id: productLine(number, name, {}).productId,
  name,
  unit: 'g',
  storeId: market.id,
  buyFresh: false,
  buyOften: false,
  pack: null,
  brandNote: null,
  ...overrides,
});
