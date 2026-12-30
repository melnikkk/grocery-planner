import {
  groupKeyOf,
  type GroupTarget,
  type ListGroup,
  type ListLine,
  type Store,
} from '@grocery-planner/shared';

export const groupTitle = (group: ListLine['group']): string => {
  if (group.kind === 'store') {
    return group.store.name;
  }
  return group.kind === 'fresh' ? 'Buy fresh' : 'Any store';
};

export const storeGroups = (stores: ReadonlyArray<Store>): Array<ListGroup> =>
  stores.map(({ id, name }) => ({ kind: 'store', store: { id, name } }));

// What a member can choose for something added by hand, in the order the choices are shown.
export const choosableGroups = (stores: ReadonlyArray<Store>): Array<ListGroup> => [
  { kind: 'any' },
  ...storeGroups(stores),
  { kind: 'fresh' },
];

// Nothing can be added to a group that is not offered, such as a store that was deleted.
export const offeredKey = (
  groups: ReadonlyArray<ListGroup>,
  key: string | null | undefined,
): string | undefined => groups.map(groupKeyOf).find((offered) => offered === key);

export const targetOf = (group: ListGroup): GroupTarget =>
  group.kind === 'store' ? { kind: group.kind, storeId: group.store.id } : { kind: group.kind };

// The group that a value of groupKeyOf stands for.
export const targetOfKey = (key: string): GroupTarget =>
  key === 'fresh' || key === 'any' ? { kind: key } : { kind: 'store', storeId: key };

export const viewedTarget = (viewed: string | null, stores: ReadonlyArray<Store>): GroupTarget =>
  targetOfKey(offeredKey(choosableGroups(stores), viewed) ?? 'any');
