import { needOf, summedNeed, type Need } from './need';
import type { Quantity } from './units';

export const quantityNeed = (quantity: Quantity | null): Need =>
  needOf([{ quantity, portions: 1, recipePortions: 1 }]);

interface CountedLine {
  need: Need;
  customQuantity: Quantity | null;
  isNeeded: boolean;
  extra: Need | null;
}

export const withExtra = (menuPart: Need, extra: Need | null): Need =>
  extra === null ? menuPart : summedNeed([menuPart, extra]);

// A manual amount replaces the calculated need, unless the line only holds an extra by now.
export const menuPartOf = ({ need, customQuantity, isNeeded, extra }: CountedLine): Need =>
  customQuantity === null || (extra !== null && !isNeeded) ? need : quantityNeed(customQuantity);

export const countedNeed = (line: CountedLine): Need => withExtra(menuPartOf(line), line.extra);
