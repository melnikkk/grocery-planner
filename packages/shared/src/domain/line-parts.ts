import type { lineStatuses } from './line-status';
import { noAmounts, type Need } from './need';

// One line of a product on a menu: the menu's share of the need, and an extra part.
export interface LineParts {
  status: (typeof lineStatuses)[number];
  need: Need;
  covered: Need;
  isNeeded: boolean;
  extra: Need | null;
}

// A line holding an extra shows no menu amount once the menu needs nothing of it. Without one,
// it keeps the need it last showed.
export const notNeeded = <Line extends LineParts>(line: Line): Line => ({
  ...line,
  isNeeded: false,
  need: line.extra === null ? line.need : noAmounts,
});
