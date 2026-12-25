import type { ListLine } from '@grocery-planner/shared';

type Kind = ListLine['group']['kind'];

export interface LineGroup {
  key: string;
  kind: Kind;
  title: string;
  lines: Array<ListLine>;
}

const emptyGroup = (group: ListLine['group']): LineGroup => {
  if (group.kind === 'store') {
    return { key: group.store.id, kind: group.kind, title: group.store.name, lines: [] };
  }
  const title = group.kind === 'fresh' ? 'Buy fresh' : 'Any store';
  return { key: group.kind, kind: group.kind, title, lines: [] };
};

const positions: Record<Kind, number> = { store: 0, fresh: 1, any: 2 };

// Stores in alphabetical order come first. Lines keep the order they arrive in.
export const groupLines = (lines: ReadonlyArray<ListLine>): Array<LineGroup> => {
  const groups = new Map<string, LineGroup>();
  for (const line of lines) {
    const empty = emptyGroup(line.group);
    const group = groups.get(empty.key) ?? empty;
    group.lines.push(line);
    groups.set(group.key, group);
  }
  return [...groups.values()].toSorted(
    (first, second) =>
      positions[first.kind] - positions[second.kind] || first.title.localeCompare(second.title),
  );
};
