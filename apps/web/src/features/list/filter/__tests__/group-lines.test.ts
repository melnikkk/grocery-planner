import { describe, expect, it } from 'vitest';
import type { ListLine, ProductLine } from '@grocery-planner/shared';
import { filterChips, filterView, groupLines } from '../group-lines';

const line = (name: string, group: ProductLine['group']): ProductLine => ({
  kind: 'product',
  id: name,
  productId: name,
  name,
  isNeeded: true,
  extra: null,
  brandNote: null,
  pack: null,
  need: { g: null, ml: null, pcs: null, pack: null },
  customQuantity: null,
  status: 'open',
  group,
  movedFrom: null,
});

const store = (name: string): ProductLine['group'] => ({
  kind: 'store',
  store: { id: name, name },
});

describe('groupLines', () => {
  it('puts stores in alphabetical order, then buy fresh, then any store', () => {
    const groups = groupLines([
      line('Apples', { kind: 'any' }),
      line('Bread', store('Zoo')),
      line('Cherries', { kind: 'fresh' }),
      line('Dill', store('Żabka')),
      line('Eggs', store('aldi')),
      line('Figs', store('Zoo')),
    ]);

    expect(groups.map(({ title, lines }) => [title, lines.map(({ name }) => name)])).toEqual([
      ['aldi', ['Eggs']],
      ['Żabka', ['Dill']],
      ['Zoo', ['Bread', 'Figs']],
      ['Buy fresh', ['Cherries']],
      ['Any store', ['Apples']],
    ]);
  });

  it('puts taken lines below the others and counts them', () => {
    const groups = groupLines([
      { ...line('Apples', store('aldi')), status: 'taken' },
      line('Bread', store('aldi')),
      { ...line('Cherries', store('aldi')), status: 'taken' },
      line('Dill', store('aldi')),
      line('Eggs', { kind: 'any' }),
    ]);

    expect(groups.map(({ taken, lines }) => [taken, lines.map(({ name }) => name)])).toEqual([
      [2, ['Bread', 'Dill', 'Apples', 'Cherries']],
      [0, ['Eggs']],
    ]);
  });

  it('has no empty groups', () => {
    expect(groupLines([])).toEqual([]);
  });
});

const taken = (name: string, group: ProductLine['group']): ProductLine => ({
  ...line(name, group),
  status: 'taken',
});

const atHome = (name: string, group: ProductLine['group']): ProductLine => ({
  ...line(name, group),
  status: 'at_home',
});

describe('filterChips', () => {
  it('counts the lines still to take, also none', () => {
    const chips = filterChips([
      line('Apples', store('aldi')),
      taken('Bread', store('Zoo')),
      atHome('Cherries', { kind: 'fresh' }),
      line('Dill', { kind: 'any' }),
    ]);

    expect(chips.map(({ key, title, open }) => [key, title, open])).toEqual([
      [null, 'All', 2],
      ['aldi', 'aldi', 1],
      ['Zoo', 'Zoo', 0],
      ['fresh', 'Buy fresh', 0],
      ['any', 'Any store', 1],
    ]);
  });
});

const titles = (lines: ReadonlyArray<ListLine>, chosen: string | null) =>
  filterView(lines, chosen).groups.map(({ title }) => title);

describe('filterView', () => {
  const oneOfEach = [
    line('Apples', store('aldi')),
    line('Bread', { kind: 'fresh' }),
    line('Cherries', { kind: 'any' }),
    line('Dill', store('Zoo')),
  ];

  it.each([
    [null, ['aldi', 'Zoo', 'Buy fresh', 'Any store'], null],
    ['aldi', ['aldi', 'You can also get here'], null],
    ['fresh', ['Buy fresh'], null],
    ['any', ['Any store'], null],
    ['gone', ['You can also get here'], 'This store has no lines of its own.'],
  ])('shows with the filter %j the groups %j', (chosen, shown, note) => {
    expect(titles(oneOfEach, chosen)).toEqual(shown);
    expect(filterView(oneOfEach, chosen).note?.sentences ?? null).toEqual(note && [note]);
  });

  it('notes that nothing is shown', () => {
    expect(filterView([], 'fresh').note).toEqual({
      sentences: ['This group has no lines.'],
      finished: false,
    });
  });

  it('keeps the lines at home apart', () => {
    const view = filterView([atHome('Apples', store('aldi')), line('Bread', store('aldi'))], null);

    expect(view.atHome.map(({ name }) => name)).toEqual(['Apples']);
    expect(view.groups.map(({ lines }) => lines.map(({ name }) => name))).toEqual([['Bread']]);
  });

  it.each([
    [[], []],
    [[line('Cherries', { kind: 'any' })], ['1 more you can get anywhere.']],
    [
      [line('Cherries', { kind: 'any' }), line('Dill', { kind: 'any' })],
      ['2 more you can get anywhere.'],
    ],
    [[taken('Cherries', { kind: 'any' })], []],
  ])('says that a store is finished, with %j', (others, anywhere) => {
    const { note } = filterView(
      [taken('Apples', store('aldi')), atHome('Bread', store('aldi')), ...others],
      'aldi',
    );

    expect(note).toEqual({
      sentences: ['Everything from aldi is taken.', ...anywhere],
      finished: true,
    });
  });

  it.each([
    ['has an open line', [taken('Apples', store('aldi')), line('Bread', store('aldi'))], 'aldi'],
    ['has lines at home alone', [atHome('Apples', store('aldi'))], 'aldi'],
    ['is not filtered', [taken('Apples', store('aldi'))], null],
    ['is bought fresh', [taken('Apples', { kind: 'fresh' })], 'fresh'],
    ['is any store', [taken('Apples', { kind: 'any' })], 'any'],
  ])('does not call a group finished that %s', (_case, lines, chosen) => {
    expect(filterView(lines, chosen).note).toBeNull();
  });

  it('puts any store before a finished store only', () => {
    const any = line('Cherries', { kind: 'any' });

    expect(titles([line('Apples', store('aldi')), any], 'aldi')).toEqual([
      'aldi',
      'You can also get here',
    ]);
    expect(titles([taken('Apples', store('aldi')), any], 'aldi')).toEqual([
      'You can also get here',
      'aldi',
    ]);
    expect(titles([taken('Apples', store('aldi')), any], null)).toEqual(['aldi', 'Any store']);
  });
});
