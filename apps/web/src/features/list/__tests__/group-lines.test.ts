import { describe, expect, it } from 'vitest';
import type { ListLine, MenuLine } from '@grocery-planner/shared';
import { groupLines } from '../group-lines';

const line = (name: string, group: MenuLine['group']): ListLine => ({
  kind: 'menu',
  id: name,
  name,
  brandNote: null,
  pack: null,
  need: { g: null, ml: null, pcs: null },
  customQuantity: null,
  status: 'open',
  group,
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

  it('has no empty groups', () => {
    expect(groupLines([])).toEqual([]);
  });
});
