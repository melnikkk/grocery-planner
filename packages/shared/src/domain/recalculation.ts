import type { lineStatuses } from './line-status';
import { eachDimension, hasAmounts, missingNeed, noAmounts, type Need } from './need';

interface ProductLine {
  status: (typeof lineStatuses)[number];
  need: Need;
  covered: Need;
  isNeeded: boolean;
}

interface RecalculatedLines<Line> {
  // The lines that stay, with their new need.
  kept: Array<Line>;
  removed: Array<Line>;
  // The need of an open line to create.
  added: Need | null;
}

// The need is handed out over the covering lines, oldest first, up to what each covers.
const withShares = <Line extends ProductLine>(
  need: Need,
  covering: ReadonlyArray<Line>,
): Array<Line> =>
  covering.map((line, index) => {
    if (!hasAmounts(need)) {
      return { ...line, need: noAmounts, isNeeded: true };
    }
    if (!hasAmounts(line.covered)) {
      return { ...line, isNeeded: true };
    }
    const earlier = covering.slice(0, index).map(({ covered }) => covered);
    const left = missingNeed(need, earlier);
    const share = eachDimension((unit) => {
      const unclaimed = left[unit];
      const covered = line.covered[unit];
      return unclaimed === null || covered === null ? null : Math.min(unclaimed, covered);
    });
    // Without a share it keeps the need it last showed.
    return hasAmounts(share)
      ? { ...line, need: share, isNeeded: true }
      : { ...line, isNeeded: false };
  });

// The lines of one product on one menu, oldest first. A need of null means not needed.
export const recalculatedLines = <Line extends ProductLine>(
  need: Need | null,
  lines: ReadonlyArray<Line>,
): RecalculatedLines<Line> => {
  if (need === null) {
    return {
      kept: lines
        .filter(({ status }) => status === 'taken')
        .map((line) => ({ ...line, isNeeded: false })),
      removed: lines.filter(({ status }) => status !== 'taken'),
      added: null,
    };
  }
  const covering = lines.filter(({ status }) => status !== 'open');
  const open = lines.find(({ status }) => status === 'open');
  const missing = missingNeed(
    need,
    covering.map(({ covered }) => covered),
  );
  const isOpenNeeded = hasAmounts(missing) || covering.length === 0;
  const kept = withShares(need, covering);
  if (open !== undefined && isOpenNeeded) {
    kept.push({ ...open, need: missing, isNeeded: true });
  }
  return {
    kept,
    removed: open === undefined || isOpenNeeded ? [] : [open],
    added: open === undefined && isOpenNeeded ? missing : null,
  };
};
