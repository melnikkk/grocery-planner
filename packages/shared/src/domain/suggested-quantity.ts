import type { Need } from './need';
import { toSteps } from './to-steps';
import type { Quantity } from './units';

const inUnit = (amount: number, unit: 'g' | 'ml', largeUnit: 'kg' | 'l'): Quantity =>
  amount < 1000 ? { amount, unit } : { amount: toSteps(amount, 1) / 1000, unit: largeUnit };

// One amount to start typing from. A need with two dimensions has none.
export const suggestedQuantity = ({ g, ml, pcs }: Need): Quantity | null => {
  const quantities = [
    g === null ? null : inUnit(g, 'g', 'kg'),
    ml === null ? null : inUnit(ml, 'ml', 'l'),
    pcs === null ? null : { amount: Math.ceil(pcs), unit: 'pcs' as const },
  ].filter((quantity) => quantity !== null);
  const [only, ...others] = quantities;
  return only === undefined || others.length > 0 ? null : only;
};
