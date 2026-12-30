import { describe, expect, it } from 'vitest';
import type { MenuDish } from '@grocery-planner/shared';
import { groupDishesByDay } from '../group-dishes-by-day';

const dish = (id: string, day: string | null): MenuDish => ({
  id,
  recipe: { deleted: false, productIds: [], id, name: id },
  portions: 1,
  day,
});

const days = ['2026-12-31', '2027-01-01', '2027-01-02'];

const grouped = (dishes: Array<MenuDish>) =>
  groupDishesByDay(dishes, days).map((group) => [group.day, group.dishes.map(({ id }) => id)]);

describe('groupDishesByDay', () => {
  it('gives every day in order, empty ones too, then any day, keeping the order within', () => {
    const dishes = [
      dish('a', null),
      dish('b', '2027-01-01'),
      dish('c', '2026-12-31'),
      dish('d', '2027-01-01'),
      dish('e', null),
    ];

    expect(grouped(dishes)).toEqual([
      ['2026-12-31', ['c']],
      ['2027-01-01', ['b', 'd']],
      ['2027-01-02', []],
      [null, ['a', 'e']],
    ]);
  });

  it('leaves out any day when every dish has a day', () => {
    expect(grouped([dish('a', '2027-01-01')])).toEqual([
      ['2026-12-31', []],
      ['2027-01-01', ['a']],
      ['2027-01-02', []],
    ]);
  });

  it('gives only any day when no dish has a day', () => {
    expect(grouped([dish('a', null), dish('b', null)])).toEqual([[null, ['a', 'b']]]);
  });

  it('gives no groups without dishes', () => {
    expect(grouped([])).toEqual([]);
  });
});
