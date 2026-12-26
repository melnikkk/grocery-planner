import { coveredForMenu } from './covered';
import { notNeeded, type LineParts } from './line-parts';
import { eachDimension, hasAmounts, missingNeed, noAmounts, type Need } from './need';

interface RecalculatedLines<Line> {
  // The lines that stay, with their new need.
  kept: Array<Line>;
  removed: Array<Line>;
  // The need of an open line to create.
  added: Need | null;
}

// The need is handed out over the covering lines, oldest first, up to what each covers beyond
// its extra.
const withShares = <Line extends LineParts>(
  need: Need,
  covering: ReadonlyArray<Line>,
): Array<Line> =>
  covering.map((line, index) => {
    if (!hasAmounts(need)) {
      // A line that only holds an extra has no menu part to show "to taste" on.
      return line.extra !== null && !line.isNeeded
        ? line
        : { ...line, need: noAmounts, isNeeded: true };
    }
    // Covered "to taste", unless it was bought only as an extra.
    if (!hasAmounts(line.covered) && (line.extra === null || line.isNeeded)) {
      return { ...line, isNeeded: true };
    }
    const capacity = coveredForMenu(line);
    const earlier = covering.slice(0, index).map(coveredForMenu);
    const left = missingNeed(need, earlier);
    const share = eachDimension((unit) => {
      const unclaimed = left[unit];
      const held = capacity[unit];
      return unclaimed === null || held === null ? null : Math.min(unclaimed, held);
    });
    return hasAmounts(share) ? { ...line, need: share, isNeeded: true } : notNeeded(line);
  });

// The lines of one product on one menu, oldest first. A need of null means not needed.
export const recalculatedLines = <Line extends LineParts>(
  need: Need | null,
  lines: ReadonlyArray<Line>,
): RecalculatedLines<Line> => {
  if (need === null) {
    const stays = ({ status, extra }: Line): boolean => status === 'taken' || extra !== null;
    return {
      kept: lines.filter(stays).map(notNeeded),
      removed: lines.filter((line) => !stays(line)),
      added: null,
    };
  }
  const covering = lines.filter(({ status }) => status !== 'open');
  const open = lines.find(({ status }) => status === 'open');
  const missing = missingNeed(need, covering.map(coveredForMenu));
  const isOpenNeeded = hasAmounts(missing) || covering.length === 0;
  const kept = withShares(need, covering);
  const isOpenKept = open !== undefined && (isOpenNeeded || open.extra !== null);
  if (isOpenKept) {
    kept.push(isOpenNeeded ? { ...open, need: missing, isNeeded: true } : notNeeded(open));
  }
  return {
    kept,
    removed: open === undefined || isOpenKept ? [] : [open],
    added: open === undefined && isOpenNeeded ? missing : null,
  };
};
