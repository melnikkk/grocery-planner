import { countedNeed, menuPartOf, quantityNeed, withExtra } from './counted-need';
import type { lineStatuses } from './line-status';
import { eachDimension, largerNeed, missingNeed, noAmounts, type Need } from './need';
import { packsToBuy } from './packs';
import type { Quantity } from './units';

type CoveringStatus = Exclude<(typeof lineStatuses)[number], 'open'>;

interface ShownLine {
  need: Need;
  customQuantity: Quantity | null;
  isNeeded: boolean;
  extra: Need | null;
  pack: Quantity | null;
}

// The menu's share a covering line stands for: a smaller manual amount does not lower it.
export const coveredMenuPart = (line: Omit<ShownLine, 'pack'>): Need =>
  largerNeed(line.need, menuPartOf(line));

// What the packs shown on a line hold.
const boughtInPacks = (line: ShownLine): Need => {
  const count = line.pack === null ? null : packsToBuy(countedNeed(line), line.pack);
  return line.pack === null || count === null
    ? noAmounts
    : quantityNeed({ amount: count * line.pack.amount, unit: line.pack.unit });
};

// What a line that is not to take any more counts for, however the need changes later.
export const coveredBy = (status: CoveringStatus, line: ShownLine): Need => {
  const asked = withExtra(coveredMenuPart(line), line.extra);
  if (status === 'at_home') {
    return asked;
  }
  const held = largerNeed(asked, boughtInPacks(line));
  return eachDimension((unit) => {
    const amount = held[unit];
    return amount === null || unit !== 'pcs' ? amount : Math.ceil(amount);
  });
};

// The part of what a line covers that its extra does not use up.
export const coveredForMenu = ({ covered, extra }: { covered: Need; extra: Need | null }): Need =>
  extra === null ? covered : missingNeed(covered, [extra]);
