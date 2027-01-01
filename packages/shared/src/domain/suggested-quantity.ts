import type { Need } from './need';
import { toSteps } from './to-steps';
import type { Quantity } from './units';

const inUnit = (amount: number, unit: 'g' | 'ml', largeUnit: 'kg' | 'l'): Quantity =>
  amount < 1000 ? { amount, unit } : { amount: toSteps(amount, 1) / 1000, unit: largeUnit };

// One quantity for each dimension that has an amount.
export const quantitiesOf = ({ g, ml, pcs, pack }: Need): Array<Quantity> =>
  [
    g === null ? null : inUnit(g, 'g', 'kg'),
    ml === null ? null : inUnit(ml, 'ml', 'l'),
    pcs === null ? null : { amount: Math.ceil(pcs), unit: 'pcs' as const },
    pack === null ? null : { amount: Math.ceil(pack), unit: 'pack' as const },
  ].filter((quantity) => quantity !== null);

// One amount to start typing from. A need with two dimensions has none.
export const suggestedQuantity = (need: Need): Quantity | null => {
  const [only, ...others] = quantitiesOf(need);
  return only === undefined || others.length > 0 ? null : only;
};
