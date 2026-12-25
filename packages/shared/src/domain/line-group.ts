type KeyedGroup = { kind: 'store'; store: { id: string } } | { kind: 'fresh' | 'any' };

interface PlacedLine<Group> {
  group: Group;
  movedFrom: Group | null;
}

export const groupKeyOf = (group: KeyedGroup): string =>
  group.kind === 'store' ? group.store.id : group.kind;

// A line moved to its normal group has been returned, so it is not marked as moved.
export const placedLine = <Group extends KeyedGroup>(
  normal: Group,
  moved: Group | null,
): PlacedLine<Group> =>
  moved === null || groupKeyOf(moved) === groupKeyOf(normal)
    ? { group: normal, movedFrom: null }
    : { group: moved, movedFrom: normal };

export const normalGroupOf = <Group>({ group, movedFrom }: PlacedLine<Group>): Group =>
  movedFrom ?? group;
