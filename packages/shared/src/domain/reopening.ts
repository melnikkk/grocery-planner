import { summedNeed, type Need } from './need';

interface LineNeed {
  need: Need;
  isNeeded: boolean;
}

// A reopened line takes over the need of the other open line of its product. A line that was
// no longer needed adds nothing of its own.
export const reopenedNeed = (reopened: LineNeed, open: LineNeed | undefined): LineNeed => {
  const needs = [reopened, open].flatMap((line) => (line?.isNeeded ? [line.need] : []));
  return needs.length === 0
    ? { need: reopened.need, isNeeded: false }
    : { need: summedNeed(needs), isNeeded: true };
};
