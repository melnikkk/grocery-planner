import { quantityNeed, withExtra } from './counted-need';
import { coveredForMenu, coveredMenuPart } from './covered';
import type { LineParts } from './line-parts';
import { eachDimension, hasAmounts, missingNeed, noAmounts, type Need } from './need';
import type { Quantity } from './units';

interface EditableLine extends LineParts {
  customQuantity: Quantity | null;
}

interface AddedExtra<Line> {
  // The lines to save. Without a new line, the last one got the last of the amount.
  changed: Array<Line>;
  // The extra of an open line to create, which the menu does not need. It got the last of the amount.
  added: Need | null;
}

const spareOf = (line: EditableLine): Need =>
  line.isNeeded ? missingNeed(coveredForMenu(line), [coveredMenuPart(line)]) : coveredForMenu(line);

const withMore = <Line extends LineParts>(line: Line, amount: Need): Line => ({
  ...line,
  need: line.isNeeded ? line.need : noAmounts,
  extra: withExtra(amount, line.extra),
});

const fittingIn = (amount: Need, spare: Need): Need =>
  eachDimension((unit) => {
    const wanted = amount[unit];
    const free = spare[unit];
    return wanted === null || free === null ? null : Math.min(wanted, free);
  });

// Fills what covering lines have to spare, oldest first.
const absorbed = <Line extends EditableLine>(amount: Need, covering: ReadonlyArray<Line>) => {
  const changed: Array<Line> = [];
  let rest = amount;
  for (const line of covering) {
    const share = fittingIn(rest, spareOf(line));
    if (hasAmounts(share)) {
      changed.push(withMore(line, share));
      rest = missingNeed(rest, [share]);
    }
  }
  return { changed, rest };
};

// The lines of one product on one menu, oldest first. A quantity of null is an extra without an
// amount.
export const withAddedExtra = <Line extends EditableLine>(
  quantity: Quantity | null,
  lines: ReadonlyArray<Line>,
): AddedExtra<Line> => {
  const covering = lines.filter(({ status }) => status !== 'open');
  const open = lines.find(({ status }) => status === 'open');
  const { changed, rest } = absorbed(quantityNeed(quantity), covering);
  if (quantity !== null && !hasAmounts(rest)) {
    return { changed, added: null };
  }
  const receiver = open ?? (quantity === null ? covering[0] : undefined);
  return receiver === undefined
    ? { changed, added: rest }
    : { changed: [...changed, withMore(receiver, rest)], added: null };
};
