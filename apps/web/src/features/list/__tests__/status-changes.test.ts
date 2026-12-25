import { describe, expect, it } from 'vitest';
import type { ExtraLine, MenuLine } from '@grocery-planner/shared';
import { withStatusChanges, type SentStatusChange } from '../status-changes';

const line: MenuLine = {
  kind: 'menu',
  id: 'milk',
  name: 'Milk',
  brandNote: null,
  pack: null,
  need: { g: null, ml: 750, pcs: null },
  customQuantity: null,
  status: 'open',
  group: { kind: 'any' },
};

const extra: ExtraLine = {
  kind: 'extra',
  id: 'napkins',
  name: 'Napkins',
  quantity: null,
  status: 'open',
  group: { kind: 'any' },
};

const change = (
  status: SentStatusChange['status'],
  outcome: SentStatusChange['outcome'],
): SentStatusChange => ({ lineId: line.id, status, outcome });

const shownOf = (saved: MenuLine, ...changes: Array<SentStatusChange>) => {
  const { lines, unsaved } = withStatusChanges([saved], changes);
  return { shown: lines, unsaved: [...unsaved] };
};

describe('withStatusChanges', () => {
  it('shows the result of a pending change without altering the saved line', () => {
    expect(shownOf(line, change('at_home', 'pending'))).toEqual({
      shown: [{ ...line, status: 'at_home' }],
      unsaved: [],
    });
    expect(line.status).toBe('open');
  });

  it('shows the saved line and what was not saved after a failure', () => {
    expect(shownOf(line, change('at_home', 'failed'))).toEqual({
      shown: [line],
      unsaved: [['milk', 'at_home']],
    });
  });

  it('lets a later change of a line replace an earlier one', () => {
    const failed = change('at_home', 'failed');

    expect(shownOf(line, failed, change('open', 'pending'))).toEqual({
      shown: [line],
      unsaved: [],
    });
    expect(shownOf(line, failed, change('at_home', 'settled'))).toEqual({
      shown: [line],
      unsaved: [],
    });
  });

  it('does not report a failed change whose value the server has', () => {
    const saved: MenuLine = { ...line, status: 'at_home' };

    expect(shownOf(saved, change('at_home', 'failed'))).toEqual({ shown: [saved], unsaved: [] });
  });

  it('leaves other lines alone', () => {
    const other: MenuLine = { ...line, id: 'eggs' };

    const { lines } = withStatusChanges([other, extra], [change('at_home', 'pending')]);

    expect(lines).toEqual([other, extra]);
  });

  it('ticks an extra, which is never put at home', () => {
    const shownExtra = (status: SentStatusChange['status']) =>
      withStatusChanges([extra], [{ lineId: extra.id, status, outcome: 'pending' }]).lines;

    expect(shownExtra('taken')).toEqual([{ ...extra, status: 'taken' }]);
    expect(shownExtra('at_home')).toEqual([extra]);
  });
});
