import type { MenuDish } from '@grocery-planner/shared';

interface DayGroup {
  // Null is the group of the dishes without a day.
  day: string | null;
  dishes: Array<MenuDish>;
}

export const hasDatedDish = (dishes: ReadonlyArray<MenuDish>): boolean =>
  dishes.some(({ day }) => day !== null);

// Days are shown, empty ones included, only once a dish has one.
export const groupDishesByDay = (
  dishes: ReadonlyArray<MenuDish>,
  days: ReadonlyArray<string>,
): Array<DayGroup> => {
  const shownDays = hasDatedDish(dishes) ? days : [];
  return [...shownDays, null]
    .map((day) => ({ day, dishes: dishes.filter((dish) => dish.day === day) }))
    .filter((group) => group.day !== null || group.dishes.length > 0);
};
