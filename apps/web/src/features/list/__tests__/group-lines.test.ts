import { describe, expect, it } from 'vitest';
import type { ListLine, MenuLine } from '@grocery-planner/shared';
import { groupLines, linesShownBy, missingLinesNote, titleUnder } from '../group-lines';

const line = (name: string, group: MenuLine['group']): ListLine => ({
  kind: 'menu',
  id: name,
  productId: name,
  name,
  isNeeded: true,
  brandNote: null,
  pack: null,
  need: { g: null, ml: null, pcs: null },
  customQuantity: null,
  status: 'open',
  group,
  movedFrom: null,
});

const store = (name: string): MenuLine['group'] => ({ kind: 'store', store: { id: name, name } });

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

  const oneOfEach = [
    line('Apples', store('aldi')),
    line('Bread', { kind: 'fresh' }),
    line('Cherries', { kind: 'any' }),
    line('Dill', store('Zoo')),
  ];

  it.each([
    [null, ['Apples', 'Bread', 'Cherries', 'Dill']],
    ['aldi', ['Apples', 'Cherries']],
    ['fresh', ['Bread']],
    ['any', ['Cherries']],
    ['gone', ['Cherries']],
  ])('shows with the filter %j the lines %j', (chosen, names) => {
    expect(linesShownBy(oneOfEach, chosen).map(({ name }) => name)).toEqual(names);
  });

  it.each([
    [null, ['aldi', 'Zoo', 'Buy fresh', 'Any store']],
    ['any', ['aldi', 'Zoo', 'Buy fresh', 'Any store']],
    ['fresh', ['aldi', 'Zoo', 'Buy fresh', 'Any store']],
    ['aldi', ['aldi', 'Zoo', 'Buy fresh', 'You can also get here']],
  ])('titles the groups under the filter %j %j', (chosen, titles) => {
    expect(groupLines(oneOfEach).map((group) => titleUnder(group, chosen))).toEqual(titles);
  });

  it.each([
    [null, null],
    ['aldi', null],
    ['any', null],
    ['gone', 'This store has no lines of its own.'],
  ])('notes with the filter %j %j', (chosen, note) => {
    expect(missingLinesNote(linesShownBy(oneOfEach, chosen), chosen)).toBe(note);
  });

  it('notes that nothing is shown', () => {
    expect(missingLinesNote([], 'fresh')).toBe('This group has no lines.');
  });

  it('has no empty groups', () => {
    expect(groupLines([])).toEqual([]);
  });
});
