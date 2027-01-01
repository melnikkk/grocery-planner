import type { Need } from './need';
import { toSteps } from './to-steps';
import { isCountedUnit, toBaseUnit, type Quantity } from './units';

export const packsToBuy = (need: Need, pack: Quantity): number | null => {
  const size = toBaseUnit(pack);
  const needed = need[size.unit];
  if (needed === null) {
    return null;
  }
  const bought = isCountedUnit(size.unit) ? Math.ceil(needed) : needed;
  return Math.ceil(toSteps(bought, 1000) / toSteps(size.amount, 1000));
};
