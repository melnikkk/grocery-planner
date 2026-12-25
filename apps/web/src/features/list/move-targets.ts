import {
  groupKeyOf,
  normalGroupOf,
  type ListGroup,
  type ListLine,
  type Store,
} from '@grocery-planner/shared';
import { groupTitle } from './group-lines';

interface MoveTarget {
  group: ListGroup;
  label: string;
}

// Every group but the current one. Choosing the normal one returns a moved line.
export const moveTargets = (line: ListLine, stores: ReadonlyArray<Store>): Array<MoveTarget> => {
  const current = groupKeyOf(line.group);
  const usual = groupKeyOf(normalGroupOf(line));
  const groups: Array<ListGroup> = [
    ...stores.map(({ id, name }): ListGroup => ({ kind: 'store', store: { id, name } })),
    { kind: 'fresh' },
    { kind: 'any' },
  ];
  return groups
    .filter((group) => groupKeyOf(group) !== current)
    .map((group) => ({
      group,
      label: groupKeyOf(group) === usual ? `${groupTitle(group)} (usual)` : groupTitle(group),
    }));
};
