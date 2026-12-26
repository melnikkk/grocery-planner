import type { lineStatuses } from './line-status';
import { noAmounts, type Need } from './need';
import type { Quantity } from './units';

// One line of a product on a menu: the menu's share of the need, and an extra part.
export interface LineParts {
  status: (typeof lineStatuses)[number];
  need: Need;
  covered: Need;
  isNeeded: boolean;
  extra: Need | null;
}

export interface EditableLine extends LineParts {
  // A manual amount, which replaces the menu part.
  customQuantity: Quantity | null;
}

export type LineNeed = Pick<LineParts, 'need' | 'isNeeded' | 'extra'>;

export type CountedLine = Pick<EditableLine, keyof LineNeed | 'customQuantity'>;

// A line holding an extra shows no menu amount once the menu needs nothing of it. Without one,
// it keeps the need it last showed.
export const notNeeded = <Line extends LineParts>(line: Line): Line => ({
  ...line,
  isNeeded: false,
  need: line.extra === null ? line.need : noAmounts,
});
