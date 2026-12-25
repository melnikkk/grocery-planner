import type { Menu, RecipeSummary } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { FloatingAction } from '@/shared/ui/floating-action';
import { daysOfRange, formatWeekday } from '../calendar-days';
import { groupDishesByDay } from '../group-dishes-by-day';
import { AddDishDialog } from './add-dish-dialog';
import { DishRow } from './dish-row';

interface MenuDishesProps {
  menu: Menu;
  recipes: UseQueryResult<ReadonlyArray<RecipeSummary>>;
}

export const MenuDishes = ({ menu, recipes }: MenuDishesProps) => {
  const [adding, setAdding] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const days = daysOfRange(menu);

  return (
    <div className="space-y-3">
      {menu.dishes.length === 0 && (
        <p className="text-muted-foreground">No dishes yet. Add the recipes you want to cook.</p>
      )}
      {/* Headings and rows are siblings, so that a row that changes its day is not remounted. */}
      <div className="divide-y border-y empty:hidden">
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
              />
            )),
          ),
        )}
      </div>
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
    </div>
  );
};
