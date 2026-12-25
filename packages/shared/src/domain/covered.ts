import { countedNeed, quantityNeed } from './counted-need';
import type { lineStatuses } from './line-status';
import { eachDimension, noAmounts, type Need } from './need';
import { packsToBuy } from './packs';
import type { Quantity } from './units';

type CoveringStatus = Exclude<(typeof lineStatuses)[number], 'open'>;

interface ShownLine {
  need: Need;
  customQuantity: Quantity | null;
  pack: Quantity | null;
}

const largest = (...amounts: Array<number | null>): number | null => {
  const present = amounts.filter((amount) => amount !== null);
  return present.length === 0 ? null : Math.max(...present);
};

// What the packs shown on a line hold.
const boughtInPacks = (line: ShownLine): Need => {
  const count = line.pack === null ? null : packsToBuy(countedNeed(line), line.pack);
  return line.pack === null || count === null
    ? noAmounts
    : quantityNeed({ amount: count * line.pack.amount, unit: line.pack.unit });
};

// What a line that is not to take any more counts for, however the need changes later.
export const coveredBy = (status: CoveringStatus, line: ShownLine): Need => {
  const custom = quantityNeed(line.customQuantity);
  if (status === 'at_home') {
    return eachDimension((unit) => largest(line.need[unit], custom[unit]));
  }
  const bought = boughtInPacks(line);
  return eachDimension((unit) => {
    const amount = largest(line.need[unit], custom[unit], bought[unit]);
    return amount === null || unit !== 'pcs' ? amount : Math.ceil(amount);
  });
};
