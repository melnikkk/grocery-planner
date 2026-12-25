import { groupKeyOf, type ListLine } from '@grocery-planner/shared';
import { isAtHome, isTaken, openCount } from './line-changes';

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

export interface Chip {
  key: string | null;
  title: string;
  // The number of lines still to take.
  open: number;
}

export const filterChips = (lines: ReadonlyArray<ListLine>): Array<Chip> => [
  { key: null, title: 'All', open: openCount(lines) },
  ...groupLines(lines).map(({ key, title, lines: ofGroup }) => ({
    key,
    title,
    open: openCount(ofGroup),
  })),
];

// No choice means every group. A chosen store also shows what can be bought in any store.
const linesShownBy = (
  lines: ReadonlyArray<ListLine>,
  chosen: string | null,
): ReadonlyArray<ListLine> =>
  chosen === null
    ? lines
    : lines.filter((line) => {
        const key = groupKeyOf(line.group);
        return key === chosen || (key === 'any' && isStoreFilter(chosen));
      });

// What a filter has to say about its lines, above them.
export interface ListNote {
  sentences: Array<string>;
  // The chosen store has nothing left to take.
  finished: boolean;
}

const remark = (sentence: string): ListNote => ({ sentences: [sentence], finished: false });

const noteOn = (shown: ReadonlyArray<ListLine>, chosen: string | null): ListNote | null => {
  if (shown.length === 0) {
    return remark('This group has no lines.');
  }
  if (chosen === null) {
    return null;
  }
  const own = shown.filter((line) => groupKeyOf(line.group) === chosen);
  const [first] = own;
  if (first === undefined) {
    return remark('This store has no lines of its own.');
  }
  if (!isStoreFilter(chosen) || openCount(own) > 0 || !own.some(isTaken)) {
    return null;
  }
  const taken = `Everything from ${groupTitle(first.group)} is taken.`;
  const anywhere = openCount(shown);
  return {
    sentences: anywhere === 0 ? [taken] : [taken, `${anywhere} more you can get anywhere.`],
    finished: true,
  };
};

export const filterView = (lines: ReadonlyArray<ListLine>, chosen: string | null) => {
  const shown = linesShownBy(lines, chosen);
  const note = noteOn(shown, chosen);
  const groups = groupLines(shown.filter((line) => !isAtHome(line)));
  for (const group of groups) {
    if (group.kind === 'any' && isStoreFilter(chosen)) {
      group.title = 'You can also get here';
    }
  }
  return {
    // What is left of a finished store goes to the top.
    groups: note?.finished ? groups.toReversed() : groups,
    atHome: shown.filter(isAtHome),
    note,
  };
};
