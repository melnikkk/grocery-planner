import type { MenuDish } from '@grocery-planner/shared';
import { useChangeDishDay, useChangeDishPortions, useRemoveDish } from '../mutations';
import { unsavedChange } from './unsaved-change';

export interface DishChanges {
  portions: { shown: number; problem: 'retry' | null; save: (portions: number) => void };
  day: {
    shown: string | null;
    problem: 'retry' | 'leftMenu' | null;
    save: (day: string | null) => void;
  };
  removal: { isPending: boolean; failed: boolean; remove: () => void };
}

export const useDishChanges = (
  menuId: string,
  dish: MenuDish,
  days: ReadonlyArray<string>,
  onRemoved: (dish: MenuDish) => void,
): DishChanges => {
  const changePortions = useChangeDishPortions(menuId, dish.id);
  const changeDay = useChangeDishDay(menuId, dish.id);
  const removal = useRemoveDish(menuId, dish.id);
  const portions = unsavedChange(changePortions, dish.portions);
  const day = unsavedChange(changeDay, dish.day);
  // A day that has left the menu is not shown, and sending it again cannot work.
  const dayInMenu = day.shown === null || days.includes(day.shown);
  const dayProblem = dayInMenu ? 'retry' : 'leftMenu';
  const shownDay = dayInMenu ? day.shown : dish.day;

  return {
    portions: {
      shown: portions.shown,
      problem: portions.failed ? 'retry' : null,
      save: changePortions.mutate,
    },
    day: {
      shown: shownDay,
      problem: day.failed ? dayProblem : null,
      save: changeDay.mutate,
    },
    removal: {
      isPending: removal.isPending,
      failed: removal.isError,
      remove: () => {
        // The row goes before the save has finished, which would drop a callback passed to
        // mutate. A failure is shown on the row.
        void removal.mutateAsync().then(
          () => onRemoved({ ...dish, portions: portions.shown, day: shownDay }),
          () => undefined,
        );
      },
    },
  };
};
