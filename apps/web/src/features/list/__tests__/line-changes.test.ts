import { describe, expect, it } from 'vitest';
import type { OneOffLine, ListLine, ProductLine } from '@grocery-planner/shared';
import {
  changeRequestOf,
  withLineChanges,
  type LineEdit,
  type TrackedEdit,
  withSavedLine,
  type SentEdit,
} from '../line-changes';

const line: ProductLine = {
  kind: 'product',
  id: 'milk',
  productId: 'milk',
  name: 'Milk',
  isNeeded: true,
  extra: null,
  brandNote: null,
  pack: null,
  need: { g: null, ml: 750, pcs: null, pack: null },
  customQuantity: null,
  status: 'open',
  group: { kind: 'any' },
  movedFrom: null,
};

const extra: OneOffLine = {
  kind: 'one_off',
  id: 'napkins',
  name: 'Napkins',
  quantity: null,
  status: 'open',
  group: { kind: 'any' },
  movedFrom: null,
};

const change = (status: ProductLine['status'], outcome: TrackedEdit['outcome']): TrackedEdit => ({
  lineId: line.id,
  edit: { status },
  outcome,
});

const market: ProductLine['group'] = { kind: 'store', store: { id: 'market', name: 'Market' } };

const move = (group: ProductLine['group'], outcome: TrackedEdit['outcome']): TrackedEdit => ({
  lineId: line.id,
  edit: { group },
  outcome,
});

const shownOf = (saved: ProductLine, ...changes: Array<TrackedEdit>) => {
  const { lines, unsaved } = withLineChanges([saved], changes);
  return { shown: lines, unsaved: [...unsaved] };
};

describe('withLineChanges', () => {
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
      unsaved: [['milk', [{ status: 'at_home' }]]],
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
    const saved: ProductLine = { ...line, status: 'at_home' };

    expect(shownOf(saved, change('at_home', 'failed'))).toEqual({ shown: [saved], unsaved: [] });
    expect(shownOf(line, move({ kind: 'any' }, 'failed'))).toEqual({ shown: [line], unsaved: [] });
  });

  it('leaves other lines alone', () => {
    const other: ProductLine = { ...line, id: 'eggs' };

    const { lines } = withLineChanges([other, extra], [change('at_home', 'pending')]);

    expect(lines).toEqual([other, extra]);
  });

  it('ticks an extra, which is never put at home', () => {
    const shownExtra = (status: ProductLine['status']) =>
      withLineChanges([extra], [{ lineId: extra.id, edit: { status }, outcome: 'pending' }]).lines;

    expect(shownExtra('taken')).toEqual([{ ...extra, status: 'taken' }]);
    expect(shownExtra('at_home')).toEqual([extra]);
  });

  it('shows a pending move as moved, and a move back as returned', () => {
    const moved: ProductLine = { ...line, group: market, movedFrom: { kind: 'any' } };

    expect(shownOf(line, move(market, 'pending')).shown).toEqual([moved]);
    expect(shownOf(moved, move({ kind: 'any' }, 'pending')).shown).toEqual([line]);
  });

  it('keeps a tick and a move of one line apart', () => {
    const ticked = change('taken', 'pending');
    const failedMove = move(market, 'failed');

    expect(shownOf(line, failedMove, ticked)).toEqual({
      shown: [{ ...line, status: 'taken' }],
      unsaved: [['milk', [{ group: market }]]],
    });
    expect(shownOf(line, change('taken', 'failed'), move(market, 'pending'))).toEqual({
      shown: [{ ...line, group: market, movedFrom: { kind: 'any' } }],
      unsaved: [['milk', [{ status: 'taken' }]]],
    });
  });

  it('reports a refused move apart from the changes to retry', () => {
    const { unsaved, refusedMoves } = withLineChanges(
      [line],
      [move(market, 'refused'), change('taken', 'failed')],
    );

    expect([...refusedMoves]).toEqual(['milk']);
    expect([...unsaved]).toEqual([['milk', [{ status: 'taken' }]]]);
  });

  it('does not report a failed move of a line that is saved as taken, until it is open', () => {
    const taken: ProductLine = { ...line, status: 'taken' };
    const failedMove = move(market, 'failed');

    expect(shownOf(taken, failedMove)).toEqual({ shown: [taken], unsaved: [] });
    expect(shownOf(line, failedMove).unsaved).toEqual([['milk', [{ group: market }]]]);
  });

  it('reports a move before a status, so that a retry moves the line before taking it', () => {
    const { unsaved } = shownOf(line, change('taken', 'failed'), move(market, 'failed'));

    expect(unsaved).toEqual([['milk', [{ group: market }, { status: 'taken' }]]]);
  });
});

describe('changeRequestOf', () => {
  it('sends a move to a store by its ID, and anything else as it is', () => {
    const edits: Array<LineEdit> = [{ group: market }, { group: { kind: 'fresh' } }];

    expect(edits.map(changeRequestOf)).toEqual([
      { group: { kind: 'store', storeId: 'market' } },
      { group: { kind: 'fresh' } },
    ]);
    expect(changeRequestOf({ status: 'taken' })).toEqual({ status: 'taken' });
  });
});

describe('withSavedLine', () => {
  const taken: ListLine = { ...line, id: 'taken', status: 'taken' };
  const reopening: SentEdit = { lineId: 'taken', edit: { status: 'open' } };
  const other: ListLine = { ...line, id: 'butter', productId: 'butter' };
  const lines = [line, taken, other, extra];

  it('replaces the line with the saved one', () => {
    const saved: ListLine = { ...line, status: 'taken' };

    expect(withSavedLine(lines, { lineId: line.id, edit: { status: 'taken' } }, saved)).toEqual([
      saved,
      taken,
      other,
      extra,
    ]);
  });

  it('drops the open line that was merged into a reopened one', () => {
    const saved: ListLine = { ...taken, status: 'open' };

    expect(withSavedLine(lines, reopening, saved)).toEqual([saved, other, extra]);
  });

  it('drops a reopened line that is gone', () => {
    expect(withSavedLine(lines, reopening, null)).toEqual([other, extra]);
  });
});
