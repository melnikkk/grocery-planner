import type { Menu, RecipeSummary } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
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
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Dishes</h2>
      {menu.dishes.length === 0 && (
        <p className="text-muted-foreground">No dishes yet. Add the recipes you want to cook.</p>
      )}
      {/* Headings and rows are siblings, so that a row that changes its day is not remounted. */}
      <div className="divide-y border-y empty:hidden">
        {groupDishesByDay(menu.dishes).flatMap(({ day, dishes }) =>
          [
            <h3 key={day ?? 'any-day'} className="pt-4 pb-2 font-semibold">
              {day === null ? 'Any day' : formatWeekday(day)}
            </h3>,
          ].concat(
            dishes.map((dish) => (
              <DishRow
                key={dish.id}
                menuId={menu.id}
                dish={dish}
                days={days}
                onRemove={() => {
                  addButtonRef.current?.focus();
                }}
              />
            )),
          ),
        )}
      </div>
      <DialogTrigger
        ref={addButtonRef}
        onClick={() => {
          setAdding(true);
        }}
      >
        Add dish
      </DialogTrigger>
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
    </section>
  );
};
