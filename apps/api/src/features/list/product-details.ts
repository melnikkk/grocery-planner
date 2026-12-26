import { listPlacementOf } from '@grocery-planner/shared';
import type { products } from '../../db/schema';

export type ListedProduct = Pick<
  typeof products.$inferSelect,
  'id' | 'name' | 'brandNote' | 'packAmount' | 'packUnit' | 'storeId' | 'buyFresh'
>;

// What every line of a product copies from it.
export const detailsOf = ({ name, brandNote, packAmount, packUnit }: ListedProduct) => ({
  name,
  brandNote,
  packAmount,
  packUnit,
});

// Null when the product says nothing about where it is bought.
export const usualPlacementOf = (product: ListedProduct) => {
  const placement = listPlacementOf(product);
  return placement.group === 'any' ? null : placement;
};
