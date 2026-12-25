import type { ListLine } from '@grocery-planner/shared';
import { isTaken } from './status-changes';

type Kind = ListLine['group']['kind'];

export interface LineGroup {
  key: string;
  kind: Kind;
  title: string;
  lines: Array<ListLine>;
  taken: number;
}

const groupKeyOf = (group: ListLine['group']): string =>
  group.kind === 'store' ? group.store.id : group.kind;

const titleOf = (group: ListLine['group']): string => {
  if (group.kind === 'store') {
    return group.store.name;
  }
  return group.kind === 'fresh' ? 'Buy fresh' : 'Any store';
};

const emptyGroup = (group: ListLine['group']): LineGroup => ({
  key: groupKeyOf(group),
  kind: group.kind,
  title: titleOf(group),
  lines: [],
  taken: 0,
});

// No key means every group.
export const linesInGroup = (
  lines: ReadonlyArray<ListLine>,
  key: string | null,
): ReadonlyArray<ListLine> =>
  key === null ? lines : lines.filter((line) => groupKeyOf(line.group) === key);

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
