import { groupKeyOf, type ListLine } from '@grocery-planner/shared';
import { isTaken } from './line-changes';

type Kind = ListLine['group']['kind'];

export interface LineGroup {
  key: string;
  kind: Kind;
  title: string;
  lines: Array<ListLine>;
  taken: number;
}

export const groupTitle = (group: ListLine['group']): string => {
  if (group.kind === 'store') {
    return group.store.name;
  }
  return group.kind === 'fresh' ? 'Buy fresh' : 'Any store';
};

const emptyGroup = (group: ListLine['group']): LineGroup => ({
  key: groupKeyOf(group),
  kind: group.kind,
  title: groupTitle(group),
  lines: [],
  taken: 0,
});

const isStoreFilter = (chosen: string | null): boolean =>
  chosen !== null && chosen !== 'fresh' && chosen !== 'any';

// No choice means every group. A chosen store also shows what can be bought in any store.
export const linesShownBy = (
  lines: ReadonlyArray<ListLine>,
  chosen: string | null,
): ReadonlyArray<ListLine> =>
  chosen === null
    ? lines
    : lines.filter((line) => {
        const key = groupKeyOf(line.group);
        return key === chosen || (key === 'any' && isStoreFilter(chosen));
      });

export const titleUnder = (group: LineGroup, chosen: string | null): string =>
  group.kind === 'any' && isStoreFilter(chosen) ? 'You can also get here' : group.title;

export const missingLinesNote = (
  shownLines: ReadonlyArray<ListLine>,
  chosen: string | null,
): string | null => {
  if (shownLines.length === 0) {
    return 'This group has no lines.';
  }
  const hasChosen = chosen === null || shownLines.some((line) => groupKeyOf(line.group) === chosen);
  return hasChosen ? null : 'This store has no lines of its own.';
};

const positions: Record<Kind, number> = { store: 0, fresh: 1, any: 2 };

// Stores in alphabetical order come first. Taken lines go below the others, which otherwise
// keep the order they arrive in.
export const groupLines = (lines: ReadonlyArray<ListLine>): Array<LineGroup> => {
  const groups = new Map<string, LineGroup>();
  for (const line of lines.toSorted(
    (first, second) => Number(isTaken(first)) - Number(isTaken(second)),
  )) {
    const empty = emptyGroup(line.group);
    const group = groups.get(empty.key) ?? empty;
    group.lines.push(line);
    group.taken += Number(isTaken(line));
    groups.set(group.key, group);
  }
  return [...groups.values()].toSorted(
    (first, second) =>
      positions[first.kind] - positions[second.kind] || first.title.localeCompare(second.title),
  );
};
