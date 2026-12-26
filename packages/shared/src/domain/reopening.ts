import { noAmounts, summedNeed, type Need } from './need';

interface LineNeed {
  need: Need;
  isNeeded: boolean;
  extra: Need | null;
}

// A reopened line takes over the need and the extra of the other open line of its product. A line
// that was no longer needed adds no menu amount of its own.
export const reopenedNeed = (reopened: LineNeed, open: LineNeed | undefined): LineNeed => {
  const lines = open === undefined ? [reopened] : [reopened, open];
  const needs = lines.flatMap(({ need, isNeeded }) => (isNeeded ? [need] : []));
  const extras = lines.flatMap(({ extra }) => (extra === null ? [] : [extra]));
  const extra = extras.length === 0 ? null : summedNeed(extras);
  if (needs.length > 0) {
    return { need: summedNeed(needs), isNeeded: true, extra };
  }
  return { need: extra === null ? reopened.need : noAmounts, isNeeded: false, extra };
};
