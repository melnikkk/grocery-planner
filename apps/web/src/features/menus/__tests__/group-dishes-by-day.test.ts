import { describe, expect, it } from 'vitest';
import type { MenuDish } from '@grocery-planner/shared';
import { groupDishesByDay } from '../group-dishes-by-day';

const dish = (id: string, day: string | null): MenuDish => ({
  id,
  recipe: { deleted: false, id, name: id },
  portions: 1,
  day,
});

const grouped = (dishes: Array<MenuDish>) =>
  groupDishesByDay(dishes).map((group) => [group.day, group.dishes.map(({ id }) => id)]);

describe('groupDishesByDay', () => {
  it('orders the days by date, puts any day last and keeps the order within a day', () => {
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
      [null, ['a', 'e']],
    ]);
  });

  it('leaves out groups without dishes', () => {
    expect(grouped([dish('a', '2026-12-24')])).toEqual([['2026-12-24', ['a']]]);
    expect(grouped([])).toEqual([]);
  });
});
