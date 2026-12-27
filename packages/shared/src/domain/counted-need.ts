import type { CountedLine } from './line-parts';
import { needOf, summedNeed, type Need } from './need';
import type { Quantity } from './units';

export const quantityNeed = (quantity: Quantity | null): Need =>
  needOf([{ quantity, portions: 1, recipePortions: 1 }]);

export const withExtra = (menuPart: Need, extra: Need | null): Need =>
  extra === null ? menuPart : summedNeed([menuPart, extra]);

// A manual amount counts, unless the line only holds an extra by now.
export const hasManualAmount = ({
  customQuantity,
  isNeeded,
  extra,
}: Pick<CountedLine, 'customQuantity' | 'isNeeded' | 'extra'>): boolean =>
  customQuantity !== null && (isNeeded || extra === null);

export const menuPartOf = (line: CountedLine): Need =>
  hasManualAmount(line) ? quantityNeed(line.customQuantity) : line.need;

export const countedNeed = (line: CountedLine): Need => withExtra(menuPartOf(line), line.extra);
