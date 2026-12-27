import type { GroupTarget, ListGroup, Store } from '@grocery-planner/shared';

export const storeGroups = (stores: ReadonlyArray<Store>): Array<ListGroup> =>
  stores.map(({ id, name }) => ({ kind: 'store', store: { id, name } }));

// What a member can choose for something added by hand, in the order the choices are shown.
export const choosableGroups = (stores: ReadonlyArray<Store>): Array<ListGroup> => [
  { kind: 'any' },
  ...storeGroups(stores),
  { kind: 'fresh' },
];

export const targetOf = (group: ListGroup): GroupTarget =>
  group.kind === 'store' ? { kind: group.kind, storeId: group.store.id } : { kind: group.kind };

// The group that a value of groupKeyOf stands for.
export const targetOfKey = (key: string): GroupTarget =>
  key === 'fresh' || key === 'any' ? { kind: key } : { kind: 'store', storeId: key };
