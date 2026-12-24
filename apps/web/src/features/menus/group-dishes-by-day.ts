import type { MenuDish } from '@grocery-planner/shared';

interface DayGroup {
  day: string | null;
  dishes: Array<MenuDish>;
}

export const groupDishesByDay = (dishes: ReadonlyArray<MenuDish>): Array<DayGroup> => {
  const days = [...new Set(dishes.flatMap(({ day }) => day ?? []))].toSorted();
  return [...days, null]
    .map((day) => ({ day, dishes: dishes.filter((dish) => dish.day === day) }))
    .filter((group) => group.dishes.length > 0);
};
