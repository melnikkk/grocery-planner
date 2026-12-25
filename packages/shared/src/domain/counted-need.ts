import { needOf, type Need } from './need';
import type { Quantity } from './units';

export const quantityNeed = (quantity: Quantity | null): Need =>
  needOf([{ quantity, portions: 1, recipePortions: 1 }]);

// A manual amount counts instead of the calculated need.
export const countedNeed = ({
  need,
  customQuantity,
}: {
  need: Need;
  customQuantity: Quantity | null;
}): Need => (customQuantity === null ? need : quantityNeed(customQuantity));
