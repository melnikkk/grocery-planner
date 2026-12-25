import { toSteps } from './to-steps';
import { toBaseUnit, type BaseUnit, type Quantity } from './units';

// How much of one product is needed. All null means "to taste".
export type Need = Record<BaseUnit, number | null>;

export interface IngredientUse {
  quantity: Quantity | null;
  portions: number;
  recipePortions: number;
}

// A positive amount stays positive, however small its share is.
const toThousandths = (total: number | null): number | null =>
  total === null ? null : Math.max(toSteps(total, 1000), 1) / 1000;

export const needOf = (uses: ReadonlyArray<IngredientUse>): Need => {
  const totals: Need = { g: null, ml: null, pcs: null };
  for (const { quantity, portions, recipePortions } of uses) {
    if (quantity !== null) {
      const { amount, unit } = toBaseUnit(quantity);
      totals[unit] = (totals[unit] ?? 0) + (amount * portions) / recipePortions;
    }
  }
  return {
    g: toThousandths(totals.g),
    ml: toThousandths(totals.ml),
    pcs: toThousandths(totals.pcs),
  };
};
