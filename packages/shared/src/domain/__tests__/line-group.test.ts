import { describe, expect, it } from 'vitest';
import { groupKeyOf, normalGroupOf, placedLine } from '../line-group';

type Group = { kind: 'store'; store: { id: string } } | { kind: 'fresh' } | { kind: 'any' };

const storeA: Group = { kind: 'store', store: { id: 'a' } };
const storeB: Group = { kind: 'store', store: { id: 'b' } };
const fresh: Group = { kind: 'fresh' };
const any: Group = { kind: 'any' };

describe('placedLine', () => {
  it('is in the normal group without a move', () => {
    expect(placedLine(storeA, null)).toEqual({ group: storeA, movedFrom: null });
  });

  it('is in the moved group and remembers the normal one', () => {
    expect(placedLine<Group>(storeA, storeB)).toEqual({ group: storeB, movedFrom: storeA });
    expect(placedLine<Group>(fresh, any)).toEqual({ group: any, movedFrom: fresh });
  });

  it('is returned by a move to the normal group', () => {
    expect(placedLine(storeA, { ...storeA })).toEqual({ group: storeA, movedFrom: null });
    expect(placedLine(any, { ...any })).toEqual({ group: any, movedFrom: null });
  });
});

describe('normalGroupOf', () => {
  it('is the group a line was moved from, or else the one it is in', () => {
    expect(normalGroupOf(placedLine<Group>(storeA, storeB))).toBe(storeA);
    expect(normalGroupOf(placedLine(storeA, null))).toBe(storeA);
  });
});

describe('groupKeyOf', () => {
  it('tells stores apart from each other and from the other groups', () => {
    expect([storeA, storeB, fresh, any].map(groupKeyOf)).toEqual(['a', 'b', 'fresh', 'any']);
  });
});
