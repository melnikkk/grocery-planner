import { describe, expect, it } from 'vitest';
import type { ListLine, MenuLine } from '@grocery-planner/shared';
import { groupLines, linesInGroup } from '../group-lines';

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

  it('keeps the lines of one group, or all of them without a filter', () => {
    const lines = [
      line('Apples', store('aldi')),
      line('Bread', { kind: 'fresh' }),
      line('Cherries', { kind: 'any' }),
    ];
    const namesIn = (key: string | null) => linesInGroup(lines, key).map(({ name }) => name);

    expect(namesIn(null)).toEqual(['Apples', 'Bread', 'Cherries']);
    expect(namesIn('aldi')).toEqual(['Apples']);
    expect(namesIn('fresh')).toEqual(['Bread']);
    expect(namesIn('any')).toEqual(['Cherries']);
    expect(namesIn('gone')).toEqual([]);
  });

  it('has no empty groups', () => {
    expect(groupLines([])).toEqual([]);
  });
});
