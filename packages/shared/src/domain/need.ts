import { toSteps } from './to-steps';
import { toBaseUnit, type BaseUnit, type Quantity } from './units';

// How much of one product is needed. All null means "to taste".
export type Need = Record<BaseUnit, number | null>;

export const noAmounts: Need = { g: null, ml: null, pcs: null, pack: null };

export const eachDimension = (amountOf: (unit: BaseUnit) => number | null): Need => ({
  g: amountOf('g'),
  ml: amountOf('ml'),
  pcs: amountOf('pcs'),
  pack: amountOf('pack'),
});

export const hasAmounts = ({ g, ml, pcs, pack }: Need): boolean =>
  g !== null || ml !== null || pcs !== null || pack !== null;

export interface IngredientUse {
  quantity: Quantity | null;
  portions: number;
  recipePortions: number;
}

// A positive amount stays positive, however small its share is.
const toThousandths = (total: number | null): number | null =>
  total === null ? null : Math.max(toSteps(total, 1000), 1) / 1000;

export const needOf = (uses: ReadonlyArray<IngredientUse>): Need => {
  const totals: Need = { ...noAmounts };
  for (const { quantity, portions, recipePortions } of uses) {
    if (quantity !== null) {
      const { amount, unit } = toBaseUnit(quantity);
      totals[unit] = (totals[unit] ?? 0) + (amount * portions) / recipePortions;
    }
  }
  return eachDimension((unit) => toThousandths(totals[unit]));
};

export const summedNeed = (needs: ReadonlyArray<Need>): Need =>
  eachDimension((unit) => {
    const amounts = needs.map((need) => need[unit]).filter((amount) => amount !== null);
    return toThousandths(
      amounts.length === 0 ? null : amounts.reduce((total, amount) => total + amount),
    );
  });

export const largerNeed = (one: Need, other: Need): Need =>
  eachDimension((unit) => {
    const amounts = [one[unit], other[unit]].filter((amount) => amount !== null);
    return amounts.length === 0 ? null : Math.max(...amounts);
  });

// What is still missing of a need once these amounts are covered.
export const missingNeed = (need: Need, covered: ReadonlyArray<Need>): Need => {
  const total = summedNeed(covered);
  return eachDimension((unit) => {
    const needed = need[unit];
    if (needed === null) {
      return null;
    }
    const steps = toSteps(needed - (total[unit] ?? 0), 1000);
    return steps > 0 ? steps / 1000 : null;
  });
};
