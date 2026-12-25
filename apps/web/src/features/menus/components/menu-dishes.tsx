import type { Menu, MenuDish, RecipeSummary } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { FloatingAction } from '@/shared/ui/floating-action';
import { cn } from '@/shared/ui/utils';
import { daysOfRange, formatWeekday } from '../calendar-days';
import { groupDishesByDay } from '../group-dishes-by-day';
import { removedDishMessage } from '../removed-dish-message';
import { AddDishDialog } from './add-dish-dialog';
import { DishRow } from './dish-row';
import { RemovedDishNotice } from './removed-dish-notice';

interface MenuDishesProps {
  menu: Menu;
  recipes: UseQueryResult<ReadonlyArray<RecipeSummary>>;
}

export const MenuDishes = ({ menu, recipes }: MenuDishesProps) => {
  const [adding, setAdding] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const days = daysOfRange(menu);
  // Only the dish removed last can be put back.
  const [removed, setRemoved] = useState<MenuDish>();
  const { announce, liveRegion } = useAnnouncer();

  // Without a box of its own, so that the sticky notice can stay above the button from the
  // top of the page on.
  return (
    <>
      {menu.dishes.length === 0 && (
        <p className="text-muted-foreground">No dishes yet. Add the recipes you want to cook.</p>
      )}
      {/* Headings and rows are siblings, so that a row that changes its day is not remounted.
          While the notice is shown, a focused row has to clear it too. */}
      <div
        className={cn(
          'divide-y border-y empty:hidden',
          removed !== undefined && '[&_button]:scroll-mb-(--notice-max-height)',
        )}
      >
        {groupDishesByDay(menu.dishes).flatMap(({ day, dishes }) =>
          [
            <h2 key={day ?? 'any-day'} className="pt-4 pb-2 font-semibold">
              {day === null ? 'Any day' : formatWeekday(day)}
            </h2>,
          ].concat(
            dishes.map((dish) => (
              <DishRow
                key={dish.id}
                menuId={menu.id}
                dish={dish}
                days={days}
                fallbackFocusRef={addButtonRef}
                onRemoved={(removedDish) => {
                  setRemoved(removedDish);
                  const { title, explanation } = removedDishMessage(removedDish);
                  announce(explanation === undefined ? title : `${title}. ${explanation}`);
                }}
              />
            )),
          ),
        )}
      </div>
      {removed !== undefined && (
        <RemovedDishNotice
          key={removed.id}
          menuId={menu.id}
          dish={removed}
          days={days}
          fallbackFocusRef={addButtonRef}
          onRestored={() => {
            setRemoved(undefined);
            announce(`${removed.recipe.name} was added back`);
          }}
          onDismiss={() => {
            setRemoved(undefined);
            announce('');
          }}
        />
      )}
      {liveRegion}
      <FloatingAction>
        <DialogTrigger
          ref={addButtonRef}
          size="floating"
          onClick={() => {
            setAdding(true);
          }}
        >
          <Plus aria-hidden className="size-5" />
          Add dish
        </DialogTrigger>
      </FloatingAction>
      {adding && (
        <AddDishDialog
          menuId={menu.id}
          recipes={recipes}
          fallbackFocusRef={addButtonRef}
          onDone={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
};
