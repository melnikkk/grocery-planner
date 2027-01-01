import { countedNeed, menuPartOf, quantityNeed, withExtra } from './counted-need';
import type { CountedLine, LineParts } from './line-parts';
import type { lineStatuses } from './line-status';
import { eachDimension, largerNeed, missingNeed, noAmounts, type Need } from './need';
import { packsToBuy } from './packs';
import { isCountedUnit, type Quantity } from './units';

type CoveringStatus = Exclude<(typeof lineStatuses)[number], 'open'>;

type CoveredLine = CountedLine & Pick<LineParts, 'covered'> & { pack: Quantity | null };

// The part of what a line covers that its extra does not use up.
export const coveredForMenu = ({ covered, extra }: Pick<LineParts, 'covered' | 'extra'>): Need =>
  extra === null ? covered : missingNeed(covered, [extra]);

// The menu's share a covering line stands for: a smaller manual amount does not lower it.
export const coveredMenuPart = (line: CountedLine): Need => largerNeed(line.need, menuPartOf(line));

// What the packs shown on a line hold.
const boughtInPacks = (line: Omit<CoveredLine, 'covered'>): Need => {
  const count = line.pack === null ? null : packsToBuy(countedNeed(line), line.pack);
  return line.pack === null || count === null
    ? noAmounts
    : quantityNeed({ amount: count * line.pack.amount, unit: line.pack.unit });
};

// What a line that is not to take any more counts for, however the need changes later.
export const coveredBy = (status: CoveringStatus, before: CoveredLine): Need => {
  // A line that switches between taken and at home never covers less than before, because what was
  // bought is still there.
  const line = { ...before, need: largerNeed(before.need, coveredForMenu(before)) };
  const asked = withExtra(coveredMenuPart(line), line.extra);
  if (status === 'at_home') {
    return asked;
  }
  const held = largerNeed(asked, boughtInPacks(line));
  return eachDimension((unit) => {
    const amount = held[unit];
    return amount === null || !isCountedUnit(unit) ? amount : Math.ceil(amount);
  });
};
